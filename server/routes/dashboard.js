import { Router } from 'express';
import { queryAll, queryOne } from '../database.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/dashboard
router.get('/', (req, res) => {
  try {
    const { role, user_id } = req.user;

    // Common stats for all roles
    const totalPatients = queryOne('SELECT COUNT(*) as count FROM patients').count;
    const totalDoctors = queryOne('SELECT COUNT(*) as count FROM doctors').count;
    const totalAppointments = queryOne('SELECT COUNT(*) as count FROM appointments').count;

    const scheduledAppointments = queryOne("SELECT COUNT(*) as count FROM appointments WHERE status = 'Scheduled'").count;
    const completedAppointments = queryOne("SELECT COUNT(*) as count FROM appointments WHERE status = 'Completed'").count;
    const cancelledAppointments = queryOne("SELECT COUNT(*) as count FROM appointments WHERE status = 'Cancelled'").count;

    const totalRevenue = queryOne("SELECT COALESCE(SUM(amount), 0) as total FROM billing WHERE payment_status = 'Paid'").total;
    const pendingBills = queryOne("SELECT COUNT(*) as count FROM billing WHERE payment_status = 'Pending'").count;
    const overdueBills = queryOne("SELECT COUNT(*) as count FROM billing WHERE payment_status = 'Overdue'").count;

    // ── ADMIN Dashboard ──
    if (role === 'Admin') {
      const recentAppointments = queryAll(`
        SELECT a.*, p.name AS patient_name, d.name AS doctor_name
        FROM appointments a
        JOIN patients p ON a.patient_id = p.patient_id
        JOIN doctors d ON a.doctor_id = d.doctor_id
        ORDER BY a.date DESC, a.time DESC LIMIT 5
      `);

      const recentPatients = queryAll('SELECT * FROM patients ORDER BY patient_id DESC LIMIT 5');

      const doctorsBySpecialization = queryAll(
        'SELECT specialization, COUNT(*) as count FROM doctors GROUP BY specialization ORDER BY count DESC'
      );

      const pendingBillsList = queryAll(`
        SELECT b.*, p.name AS patient_name
        FROM billing b
        JOIN patients p ON b.patient_id = p.patient_id
        WHERE b.payment_status IN ('Pending', 'Overdue')
        ORDER BY b.bill_id DESC LIMIT 5
      `);

      return res.json({
        role: 'Admin',
        stats: {
          totalPatients, totalDoctors, totalAppointments,
          scheduledAppointments, completedAppointments, cancelledAppointments,
          totalRevenue, pendingBills, overdueBills
        },
        recentAppointments, recentPatients, doctorsBySpecialization, pendingBillsList
      });
    }

    // ── DOCTOR Dashboard ──
    if (role === 'Doctor') {
      // Find the doctor record linked to this user
      const doctor = queryOne('SELECT * FROM doctors WHERE user_id = ?', [user_id]);

      if (!doctor) {
        // Doctor not linked — show a basic view
        return res.json({
          role: 'Doctor',
          linked: false,
          stats: { totalPatients, totalDoctors, totalAppointments },
          message: 'Your account is not linked to a doctor profile. Please contact an administrator.'
        });
      }

      const myTotalAppointments = queryOne(
        'SELECT COUNT(*) as count FROM appointments WHERE doctor_id = ?', [doctor.doctor_id]
      ).count;
      const myScheduled = queryOne(
        "SELECT COUNT(*) as count FROM appointments WHERE doctor_id = ? AND status = 'Scheduled'", [doctor.doctor_id]
      ).count;
      const myCompleted = queryOne(
        "SELECT COUNT(*) as count FROM appointments WHERE doctor_id = ? AND status = 'Completed'", [doctor.doctor_id]
      ).count;
      const myPatientCount = queryOne(
        'SELECT COUNT(DISTINCT patient_id) as count FROM appointments WHERE doctor_id = ?', [doctor.doctor_id]
      ).count;

      const myUpcoming = queryAll(`
        SELECT a.*, p.name AS patient_name, p.age, p.gender, p.contact
        FROM appointments a
        JOIN patients p ON a.patient_id = p.patient_id
        WHERE a.doctor_id = ? AND a.status = 'Scheduled'
        ORDER BY a.date ASC, a.time ASC LIMIT 8
      `, [doctor.doctor_id]);

      const myRecentPatients = queryAll(`
        SELECT DISTINCT p.*
        FROM patients p
        JOIN appointments a ON p.patient_id = a.patient_id
        WHERE a.doctor_id = ?
        ORDER BY a.date DESC LIMIT 5
      `, [doctor.doctor_id]);

      return res.json({
        role: 'Doctor',
        linked: true,
        doctorProfile: doctor,
        stats: {
          myTotalAppointments,
          myScheduled,
          myCompleted,
          myPatientCount,
          totalDoctors,
          totalPatients
        },
        myUpcoming,
        myRecentPatients
      });
    }

    // ── STAFF Dashboard ──
    if (role === 'Staff') {
      const todayAppointments = queryAll(`
        SELECT a.*, p.name AS patient_name, d.name AS doctor_name
        FROM appointments a
        JOIN patients p ON a.patient_id = p.patient_id
        JOIN doctors d ON a.doctor_id = d.doctor_id
        WHERE a.status = 'Scheduled'
        ORDER BY a.date ASC, a.time ASC LIMIT 8
      `);

      const recentPatients = queryAll('SELECT * FROM patients ORDER BY patient_id DESC LIMIT 5');

      const pendingBillsList = queryAll(`
        SELECT b.*, p.name AS patient_name
        FROM billing b
        JOIN patients p ON b.patient_id = p.patient_id
        WHERE b.payment_status IN ('Pending', 'Overdue')
        ORDER BY b.bill_id DESC LIMIT 5
      `);

      const totalPendingAmount = queryOne(
        "SELECT COALESCE(SUM(amount), 0) as total FROM billing WHERE payment_status IN ('Pending', 'Overdue')"
      ).total;

      return res.json({
        role: 'Staff',
        stats: {
          totalPatients, totalAppointments,
          scheduledAppointments, pendingBills, overdueBills,
          totalRevenue, totalPendingAmount
        },
        todayAppointments, recentPatients, pendingBillsList
      });
    }

    // Fallback
    res.json({ role, stats: { totalPatients, totalDoctors, totalAppointments } });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load dashboard data.' });
  }
});

export default router;
