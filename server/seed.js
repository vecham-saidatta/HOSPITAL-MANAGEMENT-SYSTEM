import { getDb, queryAll, queryOne, runSql, saveDb } from './database.js';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parse } from 'csv-parse/sync';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readCSV(filename) {
  const filePath = path.join(__dirname, 'data', filename);
  const content = fs.readFileSync(filePath, 'utf-8');
  return parse(content, { columns: true, skip_empty_lines: true, trim: true });
}

async function seed() {
  const db = await getDb();
  console.log('🏥 Seeding Hospital Management System database...\n');

  // --- Seed Users ---
  const existingUsers = queryOne('SELECT COUNT(*) as count FROM users');
  if (existingUsers.count === 0) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    const staffPassword = bcrypt.hashSync('staff123', 10);
    const doctorPassword = bcrypt.hashSync('doctor123', 10);

    runSql('INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)',
      ['admin', hashedPassword, 'Admin', 'System Administrator']);
    runSql('INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)',
      ['staff1', staffPassword, 'Staff', 'Reception Staff']);
    runSql('INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)',
      ['dr.mehta', doctorPassword, 'Doctor', 'Dr. Sanjay Mehta']);
    runSql('INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)',
      ['dr.desai', doctorPassword, 'Doctor', 'Dr. Anita Desai']);
    console.log('✅ Users seeded (admin/admin123, staff1/staff123, dr.mehta/doctor123, dr.desai/doctor123)');
  }

  // --- Seed Patients from CSV ---
  const existingPatients = queryOne('SELECT COUNT(*) as count FROM patients');
  if (existingPatients.count === 0) {
    const patients = readCSV('patients.csv');
    for (const r of patients) {
      runSql('INSERT INTO patients (patient_id, name, age, gender, contact, medical_history) VALUES (?, ?, ?, ?, ?, ?)',
        [parseInt(r.patient_id), r.name, parseInt(r.age), r.gender, r.contact, r.medical_history]);
    }
    console.log(`✅ Patients seeded: ${patients.length} records imported from CSV`);
  }

  // --- Seed Doctors from CSV ---
  const existingDoctors = queryOne('SELECT COUNT(*) as count FROM doctors');
  if (existingDoctors.count === 0) {
    const doctors = readCSV('doctors.csv');
    for (const r of doctors) {
      runSql('INSERT INTO doctors (doctor_id, name, specialization, contact) VALUES (?, ?, ?, ?)',
        [parseInt(r.doctor_id), r.name, r.specialization, r.contact]);
    }
    // Link some doctors to user accounts
    runSql('UPDATE doctors SET user_id = 3 WHERE doctor_id = 1');
    runSql('UPDATE doctors SET user_id = 4 WHERE doctor_id = 2');
    console.log(`✅ Doctors seeded: ${doctors.length} records imported from CSV`);
  }

  // --- Seed Appointments from CSV ---
  const existingAppointments = queryOne('SELECT COUNT(*) as count FROM appointments');
  if (existingAppointments.count === 0) {
    const appointments = readCSV('appointments.csv');
    for (const r of appointments) {
      runSql('INSERT INTO appointments (appointment_id, patient_id, doctor_id, date, time, status) VALUES (?, ?, ?, ?, ?, ?)',
        [parseInt(r.appointment_id), parseInt(r.patient_id), parseInt(r.doctor_id), r.date, r.time, r.status]);
    }
    console.log(`✅ Appointments seeded: ${appointments.length} records imported from CSV`);
  }

  // --- Seed Billing from CSV ---
  const existingBilling = queryOne('SELECT COUNT(*) as count FROM billing');
  if (existingBilling.count === 0) {
    const billing = readCSV('billing.csv');
    for (const r of billing) {
      runSql('INSERT INTO billing (bill_id, patient_id, amount, payment_status, description) VALUES (?, ?, ?, ?, ?)',
        [parseInt(r.bill_id), parseInt(r.patient_id), parseFloat(r.amount), r.payment_status, r.description]);
    }
    console.log(`✅ Billing seeded: ${billing.length} records imported from CSV`);
  }

  // --- Seed Life Insurance Policies ---
  const existingInsurance = queryOne('SELECT COUNT(*) as count FROM life_insurance');
  if (existingInsurance.count === 0) {
    const insurancePolicies = [
      { policy_id: 'LI-2025-0001', customer_name: 'Rajesh Kumar', age: 35, policy_type: 'Term Life', premium_amount: 12000, coverage_amount: 5000000, start_date: '2025-01-15', expiry_date: '2045-01-15', policy_status: 'Active' },
      { policy_id: 'LI-2025-0002', customer_name: 'Priya Sharma', age: 28, policy_type: 'Whole Life', premium_amount: 25000, coverage_amount: 10000000, start_date: '2025-03-01', expiry_date: '2065-03-01', policy_status: 'Active' },
      { policy_id: 'LI-2025-0003', customer_name: 'Anil Verma', age: 45, policy_type: 'Endowment', premium_amount: 18000, coverage_amount: 3000000, start_date: '2025-02-10', expiry_date: '2040-02-10', policy_status: 'Active' },
      { policy_id: 'LI-2024-0001', customer_name: 'Sunita Patel', age: 52, policy_type: 'Universal Life', premium_amount: 30000, coverage_amount: 8000000, start_date: '2024-06-01', expiry_date: '2025-06-01', policy_status: 'Expired' },
      { policy_id: 'LI-2024-0002', customer_name: 'Vikram Singh', age: 40, policy_type: 'Unit Linked', premium_amount: 20000, coverage_amount: 6000000, start_date: '2024-01-20', expiry_date: '2025-01-20', policy_status: 'Expired' },
      { policy_id: 'LI-2026-0001', customer_name: 'Meera Joshi', age: 30, policy_type: 'Term Life', premium_amount: 8000, coverage_amount: 4000000, start_date: '2026-04-01', expiry_date: '2046-04-01', policy_status: 'Pending' },
      { policy_id: 'LI-2026-0002', customer_name: 'Arjun Reddy', age: 33, policy_type: 'Whole Life', premium_amount: 22000, coverage_amount: 7500000, start_date: '2026-04-15', expiry_date: '2066-04-15', policy_status: 'Pending' },
      { policy_id: 'LI-2025-0004', customer_name: 'Kavitha Nair', age: 38, policy_type: 'Term Life', premium_amount: 15000, coverage_amount: 5500000, start_date: '2025-05-10', expiry_date: '2050-05-10', policy_status: 'Active' },
      { policy_id: 'LI-2025-0005', customer_name: 'Deepak Gupta', age: 42, policy_type: 'Endowment', premium_amount: 20000, coverage_amount: 4500000, start_date: '2025-07-01', expiry_date: '2045-07-01', policy_status: 'Active' },
      { policy_id: 'LI-2024-0003', customer_name: 'Lakshmi Iyer', age: 55, policy_type: 'Universal Life', premium_amount: 35000, coverage_amount: 9000000, start_date: '2024-03-15', expiry_date: '2025-03-15', policy_status: 'Expired' },
      { policy_id: 'LI-2025-0006', customer_name: 'Rahul Mishra', age: 29, policy_type: 'Unit Linked', premium_amount: 16000, coverage_amount: 5000000, start_date: '2025-08-20', expiry_date: '2055-08-20', policy_status: 'Active' },
      { policy_id: 'LI-2026-0003', customer_name: 'Sneha Kapoor', age: 26, policy_type: 'Term Life', premium_amount: 7500, coverage_amount: 3500000, start_date: '2026-05-01', expiry_date: '2056-05-01', policy_status: 'Pending' },
      { policy_id: 'LI-2025-0007', customer_name: 'Mohan Das', age: 48, policy_type: 'Whole Life', premium_amount: 28000, coverage_amount: 12000000, start_date: '2025-09-10', expiry_date: '2065-09-10', policy_status: 'Active' },
      { policy_id: 'LI-2025-0008', customer_name: 'Ananya Chatterjee', age: 31, policy_type: 'Endowment', premium_amount: 14000, coverage_amount: 4000000, start_date: '2025-10-05', expiry_date: '2045-10-05', policy_status: 'Active' },
      { policy_id: 'LI-2026-0004', customer_name: 'Siddharth Rao', age: 36, policy_type: 'Universal Life', premium_amount: 24000, coverage_amount: 7000000, start_date: '2026-06-01', expiry_date: '2056-06-01', policy_status: 'Pending' },
    ];

    for (const p of insurancePolicies) {
      runSql(
        `INSERT INTO life_insurance (policy_id, customer_name, age, policy_type, premium_amount, coverage_amount, start_date, expiry_date, policy_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [p.policy_id, p.customer_name, p.age, p.policy_type, p.premium_amount, p.coverage_amount, p.start_date, p.expiry_date, p.policy_status]
      );
    }
    console.log(`✅ Life Insurance seeded: ${insurancePolicies.length} policies`);
  }

  saveDb();
  console.log('\n🎉 Database seeding complete!');
  process.exit(0);
}

seed().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
