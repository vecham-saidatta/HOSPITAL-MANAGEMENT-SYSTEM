import { Router } from 'express';
import { queryAll, queryOne, runSql, getLastInsertId } from '../database.js';
import { authenticate, authorize, sanitizeInput } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);
router.use(sanitizeInput);

// GET /api/doctors
router.get('/', (req, res) => {
  try {
    const { search, specialization } = req.query;
    let query = 'SELECT * FROM doctors WHERE 1=1';
    const params = [];

    if (search) {
      query += ' AND (name LIKE ? OR specialization LIKE ? OR contact LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    if (specialization) { query += ' AND specialization = ?'; params.push(specialization); }
    query += ' ORDER BY doctor_id ASC';

    res.json(queryAll(query, params));
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve doctors.' });
  }
});

// GET /api/doctors/specializations
router.get('/specializations', (req, res) => {
  try {
    const specs = queryAll('SELECT DISTINCT specialization FROM doctors ORDER BY specialization');
    res.json(specs.map(s => s.specialization));
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve specializations.' });
  }
});

// GET /api/doctors/:id
router.get('/:id', (req, res) => {
  try {
    const doctor = queryOne('SELECT * FROM doctors WHERE doctor_id = ?', [parseInt(req.params.id)]);
    if (!doctor) return res.status(404).json({ error: 'Doctor not found.' });
    res.json(doctor);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve doctor.' });
  }
});

// POST /api/doctors
router.post('/', authorize('Admin'), (req, res) => {
  try {
    const { name, specialization, contact, availability } = req.body;
    if (!name || !specialization || !contact) {
      return res.status(400).json({ error: 'Name, specialization, and contact are required.' });
    }
    runSql('INSERT INTO doctors (name, specialization, contact, availability) VALUES (?, ?, ?, ?)',
      [name, specialization, contact, availability || 'Available']);
    const id = getLastInsertId();
    const doctor = queryOne('SELECT * FROM doctors WHERE doctor_id = ?', [id]);
    res.status(201).json(doctor);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create doctor.' });
  }
});

// PUT /api/doctors/:id
router.put('/:id', authorize('Admin'), (req, res) => {
  try {
    const { name, specialization, contact, availability } = req.body;
    const existing = queryOne('SELECT * FROM doctors WHERE doctor_id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Doctor not found.' });

    runSql('UPDATE doctors SET name = ?, specialization = ?, contact = ?, availability = ? WHERE doctor_id = ?',
      [name || existing.name, specialization || existing.specialization,
       contact || existing.contact, availability || existing.availability,
       parseInt(req.params.id)]);
    const doctor = queryOne('SELECT * FROM doctors WHERE doctor_id = ?', [parseInt(req.params.id)]);
    res.json(doctor);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update doctor.' });
  }
});

// DELETE /api/doctors/:id
router.delete('/:id', authorize('Admin'), (req, res) => {
  try {
    const existing = queryOne('SELECT * FROM doctors WHERE doctor_id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Doctor not found.' });
    runSql('DELETE FROM doctors WHERE doctor_id = ?', [parseInt(req.params.id)]);
    res.json({ message: 'Doctor deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete doctor.' });
  }
});

export default router;
