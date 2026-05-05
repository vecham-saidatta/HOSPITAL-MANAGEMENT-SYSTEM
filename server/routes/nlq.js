import { Router } from 'express';
import { queryAll } from '../database.js';
import { authenticate, sanitizeInput } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);
router.use(sanitizeInput);

// ──────────────────── Schema Metadata ────────────────────
const SCHEMA = {
  patients: {
    table: 'patients',
    columns: {
      patient_id: 'integer', name: 'text', age: 'integer',
      gender: 'text', contact: 'text', medical_history: 'text',
      created_at: 'datetime', updated_at: 'datetime'
    },
    aliases: ['patient', 'patients', 'people', 'person', 'individual', 'individuals'],
    displayName: 'Patients'
  },
  doctors: {
    table: 'doctors',
    columns: {
      doctor_id: 'integer', name: 'text', specialization: 'text',
      contact: 'text', availability: 'text'
    },
    aliases: ['doctor', 'doctors', 'dr', 'dr.', 'physician', 'physicians', 'specialist', 'specialists'],
    displayName: 'Doctors'
  },
  appointments: {
    table: 'appointments',
    joins: `
      JOIN patients p ON appointments.patient_id = p.patient_id
      JOIN doctors d ON appointments.doctor_id = d.doctor_id
    `,
    selectExtra: ', p.name AS patient_name, d.name AS doctor_name, d.specialization',
    columns: {
      appointment_id: 'integer', patient_id: 'integer', doctor_id: 'integer',
      date: 'date', time: 'time', status: 'text', created_at: 'datetime'
    },
    aliases: ['appointment', 'appointments', 'visit', 'visits', 'schedule', 'booking', 'bookings', 'meeting', 'meetings'],
    displayName: 'Appointments'
  },
  billing: {
    table: 'billing',
    joins: 'JOIN patients p ON billing.patient_id = p.patient_id',
    selectExtra: ', p.name AS patient_name',
    columns: {
      bill_id: 'integer', patient_id: 'integer', amount: 'real',
      payment_status: 'text', description: 'text', created_at: 'datetime'
    },
    aliases: ['bill', 'bills', 'billing', 'payment', 'payments', 'invoice', 'invoices', 'charge', 'charges', 'fee', 'fees'],
    displayName: 'Billing'
  }
};

// ──────────────────── Helper Functions ────────────────────

function detectTable(query) {
  const lower = query.toLowerCase();

  // Check explicit aliases
  for (const [key, schema] of Object.entries(SCHEMA)) {
    for (const alias of schema.aliases) {
      // Use word boundary matching
      const regex = new RegExp(`\\b${alias.replace('.', '\\.')}\\b`, 'i');
      if (regex.test(lower)) {
        return key;
      }
    }
  }

  // Context clues
  if (/\b(age|gender|medical.?history)\b/i.test(lower)) return 'patients';
  if (/\b(specializ|cardio|neuro|ortho|derma|pediatr|surgeon|surgery|ophthal|ent|gynec|urolog|oncolog|radiol|anesthesi|psychiat|availab)\b/i.test(lower)) return 'doctors';
  if (/\b(schedul|cancel|complet|today|tomorrow|yesterday|date|time|upcoming|past)\b/i.test(lower)) return 'appointments';
  if (/\b(paid|pending|overdue|amount|total|revenue|₹|\$|money|cost|expensive|cheap)\b/i.test(lower)) return 'billing';

  return null;
}

function extractNameMention(query) {
  // "for Dr. John" / "for Dr John" / "by Dr. Smith" / "named John"
  const drMatch = query.match(/\b(?:dr\.?\s+|doctor\s+)(\w+(?:\s+\w+)?)/i);
  if (drMatch) return { name: drMatch[1].trim(), isDoctor: true };

  const forMatch = query.match(/\b(?:for|named|called|by|of|patient)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/);
  if (forMatch) return { name: forMatch[1].trim(), isDoctor: false };

  return null;
}

function extractAge(query) {
  const conditions = [];
  const lower = query.toLowerCase();

  // "above age 50", "older than 50", "age > 50", "age greater than 50"
  let m = lower.match(/\b(?:above|over|older\s+than|greater\s+than|more\s+than|exceeding|>\s*=?\s*)\s*(?:age\s+)?(\d+)/);
  if (!m) m = lower.match(/\bage\s*(?:>|>=|above|over|greater\s+than|more\s+than)\s*(\d+)/);
  if (m) conditions.push({ op: '>=', val: parseInt(m[1]) });

  // "below age 30", "younger than 30", "under 30", "age < 30"
  let m2 = lower.match(/\b(?:below|under|younger\s+than|less\s+than|<\s*=?\s*)\s*(?:age\s+)?(\d+)/);
  if (!m2) m2 = lower.match(/\bage\s*(?:<|<=|below|under|less\s+than)\s*(\d+)/);
  if (m2) conditions.push({ op: '<=', val: parseInt(m2[1]) });

  // "age 50", "aged 50", "age is 50", "age = 50"
  const exact = lower.match(/\bage[d]?\s*(?:is|=|of)?\s*(\d+)\b/);
  if (exact && conditions.length === 0) conditions.push({ op: '=', val: parseInt(exact[1]) });

  // "between 20 and 40"
  const between = lower.match(/\b(?:age\s+)?between\s+(\d+)\s+and\s+(\d+)/);
  if (between) {
    conditions.length = 0;
    conditions.push({ op: '>=', val: parseInt(between[1]) }, { op: '<=', val: parseInt(between[2]) });
  }

  return conditions;
}

function extractGender(query) {
  const lower = query.toLowerCase();
  if (/\b(male|men|man|boy)\b/.test(lower) && !/\bfemale\b/.test(lower)) return 'Male';
  if (/\b(female|women|woman|girl)\b/.test(lower)) return 'Female';
  return null;
}

function extractStatus(query) {
  const lower = query.toLowerCase();
  if (/\bschedul/i.test(lower)) return 'Scheduled';
  if (/\bcomplet/i.test(lower)) return 'Completed';
  if (/\bcancel/i.test(lower)) return 'Cancelled';
  return null;
}

function extractPaymentStatus(query) {
  const lower = query.toLowerCase();
  if (/\bpaid\b/i.test(lower) && !/\bunpaid\b/i.test(lower)) return 'Paid';
  if (/\b(pending|unpaid)\b/i.test(lower)) return 'Pending';
  if (/\b(overdue|late|due)\b/i.test(lower)) return 'Overdue';
  return null;
}

function extractAmount(query) {
  const conditions = [];
  const lower = query.toLowerCase();

  const above = lower.match(/\b(?:amount\s+)?(?:above|over|greater\s+than|more\s+than|exceeding|>\s*=?\s*)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/);
  if (above) conditions.push({ op: '>=', val: parseFloat(above[1]) });

  const below = lower.match(/\b(?:amount\s+)?(?:below|under|less\s+than|<\s*=?\s*)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/);
  if (below) conditions.push({ op: '<=', val: parseFloat(below[1]) });

  const between = lower.match(/\bamount\s+between\s+(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s+and\s+(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/);
  if (between) {
    conditions.length = 0;
    conditions.push({ op: '>=', val: parseFloat(between[1]) }, { op: '<=', val: parseFloat(between[2]) });
  }

  return conditions;
}

function extractDate(query) {
  const lower = query.toLowerCase();
  const today = new Date();

  const formatDate = (d) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  if (/\btoday\b/.test(lower)) return { type: 'exact', date: formatDate(today) };
  if (/\btomorrow\b/.test(lower)) {
    const t = new Date(today); t.setDate(t.getDate() + 1);
    return { type: 'exact', date: formatDate(t) };
  }
  if (/\byesterday\b/.test(lower)) {
    const y = new Date(today); y.setDate(y.getDate() - 1);
    return { type: 'exact', date: formatDate(y) };
  }
  if (/\b(?:this\s+week|current\s+week)\b/.test(lower)) {
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay());
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { type: 'range', from: formatDate(start), to: formatDate(end) };
  }
  if (/\b(?:this\s+month|current\s+month)\b/.test(lower)) {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return { type: 'range', from: formatDate(start), to: formatDate(end) };
  }
  if (/\b(?:next\s+week)\b/.test(lower)) {
    const start = new Date(today);
    start.setDate(today.getDate() + (7 - today.getDay()));
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { type: 'range', from: formatDate(start), to: formatDate(end) };
  }
  if (/\b(upcoming|future|later)\b/.test(lower)) {
    return { type: 'after', date: formatDate(today) };
  }
  if (/\b(past|previous|history|earlier)\b/.test(lower)) {
    return { type: 'before', date: formatDate(today) };
  }

  // Explicit date: 2026-04-08, April 8 2026, etc.
  const explicitDate = lower.match(/(\d{4}[-/]\d{2}[-/]\d{2})/);
  if (explicitDate) return { type: 'exact', date: explicitDate[1].replace(/\//g, '-') };

  return null;
}

function extractSpecialization(query) {
  const lower = query.toLowerCase();
  const specs = [
    'cardiology', 'neurology', 'orthopedics', 'pediatrics', 'dermatology',
    'general surgery', 'ophthalmology', 'ent', 'gynecology', 'urology',
    'oncology', 'radiology', 'anesthesiology', 'psychiatry', 'general medicine',
    'pulmonology', 'nephrology', 'endocrinology', 'gastroenterology', 'rheumatology'
  ];
  for (const spec of specs) {
    if (lower.includes(spec.toLowerCase())) {
      // Title case
      return spec.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
  }
  // Partial matches
  if (/\bcardio/i.test(lower)) return 'Cardiology';
  if (/\bneuro/i.test(lower)) return 'Neurology';
  if (/\bortho/i.test(lower)) return 'Orthopedics';
  if (/\bpediatr/i.test(lower)) return 'Pediatrics';
  if (/\bderma/i.test(lower)) return 'Dermatology';
  if (/\bsurge/i.test(lower)) return 'General Surgery';
  if (/\bophthal/i.test(lower)) return 'Ophthalmology';
  if (/\bgynec/i.test(lower)) return 'Gynecology';
  if (/\burolog/i.test(lower)) return 'Urology';
  if (/\boncolog/i.test(lower)) return 'Oncology';
  if (/\bradiol/i.test(lower)) return 'Radiology';
  if (/\banesthes/i.test(lower)) return 'Anesthesiology';
  if (/\bpsychiat/i.test(lower)) return 'Psychiatry';
  if (/\bpulmon/i.test(lower)) return 'Pulmonology';
  if (/\bnephrol/i.test(lower)) return 'Nephrology';
  if (/\bendocrin/i.test(lower)) return 'Endocrinology';
  if (/\bgastro/i.test(lower)) return 'Gastroenterology';
  if (/\brheumat/i.test(lower)) return 'Rheumatology';
  return null;
}

function extractLimit(query) {
  const lower = query.toLowerCase();
  const m = lower.match(/\b(?:top|first|limit|last|recent|latest)\s+(\d+)/);
  if (m) return parseInt(m[1]);
  if (/\btop\b/.test(lower) && !m) return 10;
  return null;
}

function extractOrderBy(query, tableName) {
  const lower = query.toLowerCase();
  if (tableName === 'patients') {
    if (/\boldest\b/.test(lower)) return { col: 'age', dir: 'DESC' };
    if (/\byoungest\b/.test(lower)) return { col: 'age', dir: 'ASC' };
    if (/\bnewest\b/.test(lower) || /\brecent\b/.test(lower) || /\blatest\b/.test(lower)) return { col: 'created_at', dir: 'DESC' };
  }
  if (tableName === 'appointments') {
    if (/\bnewest\b|\brecent\b|\blatest\b/.test(lower)) return { col: 'date', dir: 'DESC' };
    if (/\bearliest\b|\bfirst\b/.test(lower)) return { col: 'date', dir: 'ASC' };
  }
  if (tableName === 'billing') {
    if (/\bhighest\b|\bmost\s+expensive\b|\btop\b|\blargest\b/.test(lower)) return { col: 'amount', dir: 'DESC' };
    if (/\blowest\b|\bcheapest\b|\bsmallest\b/.test(lower)) return { col: 'amount', dir: 'ASC' };
    if (/\brecent\b|\blatest\b|\bnewest\b/.test(lower)) return { col: 'created_at', dir: 'DESC' };
  }
  return null;
}

function isCountQuery(query) {
  return /\b(how\s+many|count|total\s+number|number\s+of)\b/i.test(query.toLowerCase());
}

// ──────────────────── Main NLQ Logic ────────────────────

function parseNaturalLanguage(userQuery) {
  const tableName = detectTable(userQuery);
  if (!tableName) {
    return {
      error: true,
      message: "I couldn't determine which data you're looking for. Try mentioning **patients**, **doctors**, **appointments**, or **billing** in your query.",
      suggestions: [
        "Show all patients",
        "List all doctors",
        "Show today's appointments",
        "List pending bills"
      ]
    };
  }

  const schema = SCHEMA[tableName];
  const t = schema.table;
  const conditions = [];
  const params = [];
  const explanations = [];

  // ─── Name filtering ───
  const nameMention = extractNameMention(userQuery);
  if (nameMention) {
    if (tableName === 'appointments') {
      if (nameMention.isDoctor) {
        conditions.push(`d.name LIKE ?`);
        params.push(`%${nameMention.name}%`);
        explanations.push(`Doctor name contains "${nameMention.name}"`);
      } else {
        conditions.push(`(p.name LIKE ? OR d.name LIKE ?)`);
        params.push(`%${nameMention.name}%`, `%${nameMention.name}%`);
        explanations.push(`Name contains "${nameMention.name}"`);
      }
    } else if (tableName === 'billing') {
      conditions.push(`p.name LIKE ?`);
      params.push(`%${nameMention.name}%`);
      explanations.push(`Patient name contains "${nameMention.name}"`);
    } else {
      conditions.push(`${t}.name LIKE ?`);
      params.push(`%${nameMention.name}%`);
      explanations.push(`Name contains "${nameMention.name}"`);
    }
  }

  // ─── Age (patients) ───
  if (tableName === 'patients') {
    const ageConditions = extractAge(userQuery);
    for (const ac of ageConditions) {
      conditions.push(`${t}.age ${ac.op} ?`);
      params.push(ac.val);
      explanations.push(`Age ${ac.op} ${ac.val}`);
    }

    const gender = extractGender(userQuery);
    if (gender) {
      conditions.push(`${t}.gender = ?`);
      params.push(gender);
      explanations.push(`Gender is ${gender}`);
    }

    // Medical history keyword
    const historyMatch = userQuery.match(/\b(?:with|having|diagnosed\s+with|history\s+of)\s+(\w[\w\s]*?)(?:\s+(?:and|or|$|,|who|that|which))/i);
    if (historyMatch) {
      conditions.push(`${t}.medical_history LIKE ?`);
      params.push(`%${historyMatch[1].trim()}%`);
      explanations.push(`Medical history contains "${historyMatch[1].trim()}"`);
    }
  }

  // ─── Specialization (doctors) ───
  if (tableName === 'doctors') {
    const spec = extractSpecialization(userQuery);
    if (spec) {
      conditions.push(`${t}.specialization LIKE ?`);
      params.push(`%${spec}%`);
      explanations.push(`Specialization is ${spec}`);
    }

    const lower = userQuery.toLowerCase();
    if (/\bavailable\b/.test(lower)) {
      conditions.push(`${t}.availability = ?`);
      params.push('Available');
      explanations.push('Currently available');
    } else if (/\bunavailable\b|\bon\s+leave\b|\bnot\s+available\b/.test(lower)) {
      conditions.push(`${t}.availability != ?`);
      params.push('Available');
      explanations.push('Currently unavailable');
    }
  }

  // ─── Appointment status & date ───
  if (tableName === 'appointments') {
    const status = extractStatus(userQuery);
    if (status) {
      conditions.push(`${t}.status = ?`);
      params.push(status);
      explanations.push(`Status is ${status}`);
    }

    const dateInfo = extractDate(userQuery);
    if (dateInfo) {
      if (dateInfo.type === 'exact') {
        conditions.push(`${t}.date = ?`);
        params.push(dateInfo.date);
        explanations.push(`Date is ${dateInfo.date}`);
      } else if (dateInfo.type === 'range') {
        conditions.push(`${t}.date >= ? AND ${t}.date <= ?`);
        params.push(dateInfo.from, dateInfo.to);
        explanations.push(`Date between ${dateInfo.from} and ${dateInfo.to}`);
      } else if (dateInfo.type === 'after') {
        conditions.push(`${t}.date >= ?`);
        params.push(dateInfo.date);
        explanations.push(`Date on or after ${dateInfo.date}`);
      } else if (dateInfo.type === 'before') {
        conditions.push(`${t}.date < ?`);
        params.push(dateInfo.date);
        explanations.push(`Date before ${dateInfo.date}`);
      }
    }
  }

  // ─── Billing ───
  if (tableName === 'billing') {
    const payStatus = extractPaymentStatus(userQuery);
    if (payStatus) {
      conditions.push(`${t}.payment_status = ?`);
      params.push(payStatus);
      explanations.push(`Payment status is ${payStatus}`);
    }

    const amountConditions = extractAmount(userQuery);
    for (const ac of amountConditions) {
      conditions.push(`${t}.amount ${ac.op} ?`);
      params.push(ac.val);
      explanations.push(`Amount ${ac.op} ₹${ac.val}`);
    }
  }

  // ─── Build SQL ───
  const isCount = isCountQuery(userQuery);
  const selectPart = isCount
    ? `SELECT COUNT(*) AS total_count FROM ${t}`
    : `SELECT ${t}.*${schema.selectExtra || ''} FROM ${t}`;

  const joinPart = schema.joins || '';
  const wherePart = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';

  // Order & Limit
  const orderBy = extractOrderBy(userQuery, tableName);
  const limit = extractLimit(userQuery);
  let orderPart = '';
  if (!isCount) {
    if (orderBy) {
      orderPart = ` ORDER BY ${t}.${orderBy.col} ${orderBy.dir}`;
      explanations.push(`Sorted by ${orderBy.col} ${orderBy.dir === 'DESC' ? 'descending' : 'ascending'}`);
    }
  }
  let limitPart = '';
  if (limit && !isCount) {
    limitPart = ` LIMIT ${limit}`;
    explanations.push(`Showing top ${limit} results`);
  }

  const sql = `${selectPart} ${joinPart} ${wherePart} ${orderPart} ${limitPart}`;

  return {
    error: false,
    sql: sql.replace(/\s+/g, ' ').trim(),
    params,
    tableName,
    displayName: schema.displayName,
    isCount,
    explanations: explanations.length > 0 ? explanations : ['Showing all records'],
    conditions: conditions.length
  };
}

// ──────────────────── API Route ────────────────────

router.post('/', (req, res) => {
  try {
    const { query: userQuery } = req.body;
    if (!userQuery || userQuery.trim().length < 3) {
      return res.status(400).json({
        error: 'Please enter a query with at least 3 characters.'
      });
    }

    const parsed = parseNaturalLanguage(userQuery.trim());
    if (parsed.error) {
      return res.json({
        success: false,
        message: parsed.message,
        suggestions: parsed.suggestions
      });
    }

    const results = queryAll(parsed.sql, parsed.params);

    res.json({
      success: true,
      table: parsed.displayName,
      tableName: parsed.tableName,
      isCount: parsed.isCount,
      count: results.length,
      total: parsed.isCount && results.length > 0 ? results[0].total_count : results.length,
      filters: parsed.explanations,
      sql: parsed.sql,
      data: results
    });
  } catch (err) {
    console.error('NLQ Error:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to process your query. Please try rephrasing.',
      error: err.message
    });
  }
});

// GET /api/nlq/suggestions — helpful example queries
router.get('/suggestions', (req, res) => {
  res.json([
    { category: 'Patients', icon: '🧑‍⚕️', queries: [
      'Show all patients above age 50',
      'List female patients',
      'Find patients with diabetes',
      'Show youngest 5 patients',
      'Count all male patients',
      'Patients aged between 30 and 60'
    ]},
    { category: 'Doctors', icon: '👨‍⚕️', queries: [
      'List all doctors',
      'Show cardiology doctors',
      'Find available doctors',
      'How many doctors are there',
      'Show neurology specialists'
    ]},
    { category: 'Appointments', icon: '📅', queries: [
      "Show today's appointments",
      'List cancelled appointments',
      'Upcoming appointments for Dr. Mehta',
      'Show completed visits this month',
      'How many appointments are scheduled',
      'List appointments this week'
    ]},
    { category: 'Billing', icon: '💳', queries: [
      'Show pending bills',
      'List overdue payments',
      'Show bills above 5000',
      'Top 5 highest bills',
      'How many bills are paid',
      'Show recent billing records'
    ]}
  ]);
});

export default router;
