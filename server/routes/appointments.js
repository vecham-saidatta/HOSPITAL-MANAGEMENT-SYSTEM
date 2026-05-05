import { Router } from 'express';
import { queryAll, queryOne, runSql, getLastInsertId } from '../database.js';
import { authenticate, authorize, sanitizeInput } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);
router.use(sanitizeInput);

// GET /api/appointments
router.get('/', (req, res) => {
  try {
    const { search, status, doctor_id, date } = req.query;
    let query = `
      SELECT a.*, p.name AS patient_name, d.name AS doctor_name, d.specialization
      FROM appointments a
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN doctors d ON a.doctor_id = d.doctor_id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      query += ' AND (p.name LIKE ? OR d.name LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s);
    }
    if (status) { query += ' AND a.status = ?'; params.push(status); }
    if (doctor_id) { query += ' AND a.doctor_id = ?'; params.push(parseInt(doctor_id)); }
    if (date) { query += ' AND a.date = ?'; params.push(date); }
    query += ' ORDER BY a.date ASC, a.time ASC';

    res.json(queryAll(query, params));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve appointments.' });
  }
});

// GET /api/appointments/:id
router.get('/:id', (req, res) => {
  try {
    const appt = queryOne(`
      SELECT a.*, p.name AS patient_name, d.name AS doctor_name, d.specialization
      FROM appointments a
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN doctors d ON a.doctor_id = d.doctor_id
      WHERE a.appointment_id = ?
    `, [parseInt(req.params.id)]);
    if (!appt) return res.status(404).json({ error: 'Appointment not found.' });
    res.json(appt);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve appointment.' });
  }
});

// POST /api/appointments — with conflict detection
router.post('/', authorize('Admin', 'Staff'), (req, res) => {
  try {
    const { patient_id, doctor_id, date, time, status } = req.body;
    if (!patient_id || !doctor_id || !date || !time) {
      return res.status(400).json({ error: 'patient_id, doctor_id, date, and time are required.' });
    }

    // Conflict check
    const conflict = queryOne(
      `SELECT * FROM appointments WHERE doctor_id = ? AND date = ? AND time = ? AND status != 'Cancelled'`,
      [parseInt(doctor_id), date, time]
    );
    if (conflict) {
      return res.status(409).json({ error: 'Scheduling conflict: this doctor already has an appointment at this date and time.' });
    }

    const patient = queryOne('SELECT patient_id FROM patients WHERE patient_id = ?', [parseInt(patient_id)]);
    if (!patient) return res.status(400).json({ error: 'Patient not found.' });
    const doctor = queryOne('SELECT doctor_id FROM doctors WHERE doctor_id = ?', [parseInt(doctor_id)]);
    if (!doctor) return res.status(400).json({ error: 'Doctor not found.' });

    runSql('INSERT INTO appointments (patient_id, doctor_id, date, time, status) VALUES (?, ?, ?, ?, ?)',
      [parseInt(patient_id), parseInt(doctor_id), date, time, status || 'Scheduled']);
    const id = getLastInsertId();

    const appt = queryOne(`
      SELECT a.*, p.name AS patient_name, d.name AS doctor_name, d.specialization
      FROM appointments a
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN doctors d ON a.doctor_id = d.doctor_id
      WHERE a.appointment_id = ?
    `, [id]);
    res.status(201).json(appt);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create appointment.' });
  }
});

// PUT /api/appointments/:id
router.put('/:id', authorize('Admin', 'Staff'), (req, res) => {
  try {
    const { patient_id, doctor_id, date, time, status } = req.body;
    const existing = queryOne('SELECT * FROM appointments WHERE appointment_id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Appointment not found.' });

    const newDate = date || existing.date;
    const newTime = time || existing.time;
    const newDoctor = doctor_id ? parseInt(doctor_id) : existing.doctor_id;

    if (date || time || doctor_id) {
      const conflict = queryOne(
        `SELECT * FROM appointments WHERE doctor_id = ? AND date = ? AND time = ? AND status != 'Cancelled' AND appointment_id != ?`,
        [newDoctor, newDate, newTime, parseInt(req.params.id)]
      );
      if (conflict) {
        return res.status(409).json({ error: 'Scheduling conflict detected.' });
      }
    }

    runSql('UPDATE appointments SET patient_id = ?, doctor_id = ?, date = ?, time = ?, status = ? WHERE appointment_id = ?',
      [patient_id ? parseInt(patient_id) : existing.patient_id,
       newDoctor, newDate, newTime, status || existing.status, parseInt(req.params.id)]);

    const appt = queryOne(`
      SELECT a.*, p.name AS patient_name, d.name AS doctor_name, d.specialization
      FROM appointments a
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN doctors d ON a.doctor_id = d.doctor_id
      WHERE a.appointment_id = ?
    `, [parseInt(req.params.id)]);
    res.json(appt);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update appointment.' });
  }
});

// DELETE /api/appointments/:id
router.delete('/:id', authorize('Admin'), (req, res) => {
  try {
    const existing = queryOne('SELECT * FROM appointments WHERE appointment_id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Appointment not found.' });
    runSql('DELETE FROM appointments WHERE appointment_id = ?', [parseInt(req.params.id)]);
    res.json({ message: 'Appointment deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete appointment.' });
  }
});

export default router;
