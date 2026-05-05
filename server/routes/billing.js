import { Router } from 'express';
import { queryAll, queryOne, runSql, getLastInsertId } from '../database.js';
import { authenticate, authorize, sanitizeInput } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);
router.use(sanitizeInput);

// GET /api/billing
router.get('/', (req, res) => {
  try {
    const { search, payment_status } = req.query;
    let query = `
      SELECT b.*, p.name AS patient_name
      FROM billing b
      JOIN patients p ON b.patient_id = p.patient_id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      query += ' AND (p.name LIKE ? OR b.description LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s);
    }
    if (payment_status) { query += ' AND b.payment_status = ?'; params.push(payment_status); }
    query += ' ORDER BY b.bill_id DESC';

    res.json(queryAll(query, params));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve billing records.' });
  }
});

// GET /api/billing/:id
router.get('/:id', (req, res) => {
  try {
    const bill = queryOne(`
      SELECT b.*, p.name AS patient_name
      FROM billing b
      JOIN patients p ON b.patient_id = p.patient_id
      WHERE b.bill_id = ?
    `, [parseInt(req.params.id)]);
    if (!bill) return res.status(404).json({ error: 'Bill not found.' });
    res.json(bill);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve bill.' });
  }
});

// POST /api/billing
router.post('/', authorize('Admin', 'Staff'), (req, res) => {
  try {
    const { patient_id, amount, payment_status, description } = req.body;
    if (!patient_id || amount === undefined) {
      return res.status(400).json({ error: 'patient_id and amount are required.' });
    }

    const patient = queryOne('SELECT patient_id FROM patients WHERE patient_id = ?', [parseInt(patient_id)]);
    if (!patient) return res.status(400).json({ error: 'Patient not found.' });

    runSql('INSERT INTO billing (patient_id, amount, payment_status, description) VALUES (?, ?, ?, ?)',
      [parseInt(patient_id), parseFloat(amount), payment_status || 'Pending', description || '']);
    const id = getLastInsertId();
    const bill = queryOne(`
      SELECT b.*, p.name AS patient_name
      FROM billing b
      JOIN patients p ON b.patient_id = p.patient_id
      WHERE b.bill_id = ?
    `, [id]);
    res.status(201).json(bill);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create bill.' });
  }
});

// PUT /api/billing/:id
router.put('/:id', authorize('Admin', 'Staff'), (req, res) => {
  try {
    const { patient_id, amount, payment_status, description } = req.body;
    const existing = queryOne('SELECT * FROM billing WHERE bill_id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Bill not found.' });

    runSql('UPDATE billing SET patient_id = ?, amount = ?, payment_status = ?, description = ? WHERE bill_id = ?',
      [patient_id ? parseInt(patient_id) : existing.patient_id,
       amount !== undefined ? parseFloat(amount) : existing.amount,
       payment_status || existing.payment_status,
       description !== undefined ? description : existing.description,
       parseInt(req.params.id)]);

    const bill = queryOne(`
      SELECT b.*, p.name AS patient_name
      FROM billing b
      JOIN patients p ON b.patient_id = p.patient_id
      WHERE b.bill_id = ?
    `, [parseInt(req.params.id)]);
    res.json(bill);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update bill.' });
  }
});

// DELETE /api/billing/:id
router.delete('/:id', authorize('Admin'), (req, res) => {
  try {
    const existing = queryOne('SELECT * FROM billing WHERE bill_id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Bill not found.' });
    runSql('DELETE FROM billing WHERE bill_id = ?', [parseInt(req.params.id)]);
    res.json({ message: 'Bill deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete bill.' });
  }
});

export default router;
