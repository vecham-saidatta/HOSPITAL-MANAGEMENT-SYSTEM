import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'hms_super_secret_key_2026';

// Authenticate JWT token from Authorization header
export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

// Role-Based Access Control middleware
export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied. Insufficient permissions.' });
    }
    next();
  };
}

// Basic input sanitizer to prevent injection
export function sanitizeInput(req, res, next) {
  const sanitize = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    const sanitized = {};
    for (const [key, val] of Object.entries(obj)) {
      if (typeof val === 'string') {
        // Strip common XSS patterns
        sanitized[key] = val.replace(/<[^>]*>/g, '').trim();
      } else {
        sanitized[key] = val;
      }
    }
    return sanitized;
  };
  if (req.body) req.body = sanitize(req.body);
  if (req.query) req.query = sanitize(req.query);
  next();
}
