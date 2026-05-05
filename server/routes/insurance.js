import { Router } from 'express';
import { queryAll, queryOne, runSql, getLastInsertId } from '../database.js';
import { authenticate, authorize, sanitizeInput } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);
router.use(sanitizeInput);

// GET /api/insurance — list all policies with filters
router.get('/', (req, res) => {
  try {
    const { search, status, policy_type, start_date, end_date } = req.query;
    let query = `SELECT * FROM life_insurance WHERE 1=1`;
    const params = [];

    if (search) {
      query += ' AND (customer_name LIKE ? OR policy_id LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s);
    }
    if (status) {
      query += ' AND policy_status = ?';
      params.push(status);
    }
    if (policy_type) {
      query += ' AND policy_type = ?';
      params.push(policy_type);
    }
    if (start_date) {
      query += ' AND start_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND expiry_date <= ?';
      params.push(end_date);
    }

    query += ' ORDER BY id DESC';
    res.json(queryAll(query, params));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve insurance policies.' });
  }
});

// GET /api/insurance/summary — summary stats for dashboard cards
router.get('/summary', (req, res) => {
  try {
    const total = queryOne('SELECT COUNT(*) as count FROM life_insurance');
    const active = queryOne("SELECT COUNT(*) as count FROM life_insurance WHERE policy_status = 'Active'");
    const expired = queryOne("SELECT COUNT(*) as count FROM life_insurance WHERE policy_status = 'Expired'");
    const pending = queryOne("SELECT COUNT(*) as count FROM life_insurance WHERE policy_status = 'Pending'");
    const totalPremium = queryOne('SELECT COALESCE(SUM(premium_amount), 0) as total FROM life_insurance');
    const totalCoverage = queryOne('SELECT COALESCE(SUM(coverage_amount), 0) as total FROM life_insurance');

    // Policy type distribution for chart
    const byType = queryAll(
      'SELECT policy_type, COUNT(*) as count FROM life_insurance GROUP BY policy_type ORDER BY count DESC'
    );

    // Status distribution for chart
    const byStatus = queryAll(
      'SELECT policy_status, COUNT(*) as count FROM life_insurance GROUP BY policy_status ORDER BY count DESC'
    );

    res.json({
      totalPolicies: total.count,
      activePolicies: active.count,
      expiredPolicies: expired.count,
      pendingPolicies: pending.count,
      totalPremium: totalPremium.total,
      totalCoverage: totalCoverage.total,
      byType,
      byStatus,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve insurance summary.' });
  }
});

// GET /api/insurance/:id — single policy
router.get('/:id', (req, res) => {
  try {
    const policy = queryOne('SELECT * FROM life_insurance WHERE id = ?', [parseInt(req.params.id)]);
    if (!policy) return res.status(404).json({ error: 'Policy not found.' });
    res.json(policy);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve policy.' });
  }
});

// POST /api/insurance — create policy
router.post('/', authorize('Admin', 'Staff'), (req, res) => {
  try {
    const { customer_name, age, policy_type, premium_amount, coverage_amount, start_date, expiry_date, policy_status } = req.body;

    if (!customer_name || !age || !policy_type || !premium_amount || !coverage_amount || !start_date || !expiry_date) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    // Generate a unique policy ID like LI-2026-XXXX
    const year = new Date().getFullYear();
    const lastPolicy = queryOne("SELECT policy_id FROM life_insurance WHERE policy_id LIKE ? ORDER BY id DESC LIMIT 1", [`LI-${year}-%`]);
    let nextNum = 1;
    if (lastPolicy) {
      const parts = lastPolicy.policy_id.split('-');
      nextNum = parseInt(parts[2]) + 1;
    }
    const policy_id = `LI-${year}-${String(nextNum).padStart(4, '0')}`;

    runSql(
      `INSERT INTO life_insurance (policy_id, customer_name, age, policy_type, premium_amount, coverage_amount, start_date, expiry_date, policy_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [policy_id, customer_name, parseInt(age), policy_type, parseFloat(premium_amount), parseFloat(coverage_amount), start_date, expiry_date, policy_status || 'Pending']
    );

    const id = getLastInsertId();
    const policy = queryOne('SELECT * FROM life_insurance WHERE id = ?', [id]);
    res.status(201).json(policy);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create policy.' });
  }
});

// PUT /api/insurance/:id — update policy
router.put('/:id', authorize('Admin', 'Staff'), (req, res) => {
  try {
    const { customer_name, age, policy_type, premium_amount, coverage_amount, start_date, expiry_date, policy_status } = req.body;
    const existing = queryOne('SELECT * FROM life_insurance WHERE id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Policy not found.' });

    runSql(
      `UPDATE life_insurance SET customer_name = ?, age = ?, policy_type = ?, premium_amount = ?, coverage_amount = ?,
       start_date = ?, expiry_date = ?, policy_status = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        customer_name || existing.customer_name,
        age ? parseInt(age) : existing.age,
        policy_type || existing.policy_type,
        premium_amount !== undefined ? parseFloat(premium_amount) : existing.premium_amount,
        coverage_amount !== undefined ? parseFloat(coverage_amount) : existing.coverage_amount,
        start_date || existing.start_date,
        expiry_date || existing.expiry_date,
        policy_status || existing.policy_status,
        parseInt(req.params.id)
      ]
    );

    const policy = queryOne('SELECT * FROM life_insurance WHERE id = ?', [parseInt(req.params.id)]);
    res.json(policy);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update policy.' });
  }
});

// DELETE /api/insurance/:id
router.delete('/:id', authorize('Admin'), (req, res) => {
  try {
    const existing = queryOne('SELECT * FROM life_insurance WHERE id = ?', [parseInt(req.params.id)]);
    if (!existing) return res.status(404).json({ error: 'Policy not found.' });
    runSql('DELETE FROM life_insurance WHERE id = ?', [parseInt(req.params.id)]);
    res.json({ message: 'Policy deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete policy.' });
  }
});

export default router;
