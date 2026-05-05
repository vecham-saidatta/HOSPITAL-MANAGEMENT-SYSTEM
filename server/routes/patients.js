import { Router } from 'express';
import { queryAll, queryOne, runSql, getLastInsertId } from '../database.js';
import { authenticate, authorize, sanitizeInput } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);
router.use(sanitizeInput);

// GET /api/patients
router.get('/', (req, res) => {
  try {
    const { search, gender, minAge, maxAge } = req.query;
    let query = 'SELECT * FROM patients WHERE 1=1';
    const params = [];

    if (search) {
      query += ' AND (name LIKE ? OR contact LIKE ? OR medical_history LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    if (gender) { query += ' AND gender = ?'; params.push(gender); }
    if (minAge) { query += ' AND age >= ?'; params.push(parseInt(minAge)); }
    if (maxAge) { query += ' AND age <= ?'; params.push(parseInt(maxAge)); }
    query += ' ORDER BY patient_id DESC';

    res.json(queryAll(query, params));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve patients.' });
  }
});

// GET /api/patients/:id
router.get('/:id', (req, res) => {
  try {
    const patient = queryOne('SELECT * FROM patients WHERE patient_id = ?', [parseInt(req.params.id)]);
    if (!patient) return res.status(404).json({ error: 'Patient not found.' });
    res.json(patient);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve patient.' });
  }
});

// POST /api/patients
router.post('/', authorize('Admin', 'Staff'), (req, res) => {
  try {
    const { name, age, gender, contact, medical_history } = req.body;
    if (!name || !age || !gender || !contact) {
      return res.status(400).json({ error: 'Name, age, gender, and contact are required.' });
    }
    runSql('INSERT INTO patients (name, age, gender, contact, medical_history) VALUES (?, ?, ?, ?, ?)',
      [name, parseInt(age), gender, contact, medical_history || '']);
    const id = getLastInsertId();
    const patient = queryOne('SELECT * FROM patients WHERE patient_id = ?', [id]);
    res.status(201).json(patient);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create patient.' });
  }
});

// PUT /api/patients/:id
router.put('/:id', authorize('Admin', 'Staff'), (req, res) => {
  try {
    const { name, age, gender, contact, medical_history } = req.body;
    const existing = queryOne('SELECT * FROM patients WHERE patient_id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Patient not found.' });

    runSql(
      `UPDATE patients SET name = ?, age = ?, gender = ?, contact = ?, medical_history = ?, updated_at = datetime('now') WHERE patient_id = ?`,
      [name || existing.name, age ? parseInt(age) : existing.age,
       gender || existing.gender, contact || existing.contact,
       medical_history !== undefined ? medical_history : existing.medical_history,
       parseInt(req.params.id)]
    );
    const patient = queryOne('SELECT * FROM patients WHERE patient_id = ?', [parseInt(req.params.id)]);
    res.json(patient);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update patient.' });
  }
});

// DELETE /api/patients/:id
router.delete('/:id', authorize('Admin'), (req, res) => {
  try {
    const existing = queryOne('SELECT * FROM patients WHERE patient_id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Patient not found.' });
    runSql('DELETE FROM patients WHERE patient_id = ?', [parseInt(req.params.id)]);
    res.json({ message: 'Patient deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete patient.' });
  }
});

export default router;
