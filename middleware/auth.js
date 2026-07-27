const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'mithaikrishna_secret_2024';

function authMiddleware(req, res, next) {
  const token = req.session?.token || req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// Role hierarchy: admin > manager > staff
const ROLE_LEVEL = { admin: 3, manager: 2, staff: 1 };

function adminMiddleware(req, res, next) {
  const token = req.session?.token || req.headers['authorization']?.split(' ')[1];
  if (!token) {
    if (req.headers['authorization'] || req.headers['content-type']?.includes('application/json')) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    return res.redirect('/admin/login');
  }
  try {
    const user = jwt.verify(token, SECRET);
    const level = ROLE_LEVEL[user.role] || 0;
    if (level < 1) return res.status(403).json({ error: 'Forbidden' });
    req.user = user;
    req.roleLevel = level;
    next();
  } catch {
    if (req.headers['authorization']) return res.status(401).json({ error: 'Invalid token' });
    res.redirect('/admin/login');
  }
}

// Manager+ only (orders, products, categories, variants, stock, coupons, banners, shipping, zones, faqs)
function managerMiddleware(req, res, next) {
  const token = req.session?.token || req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const user = jwt.verify(token, SECRET);
    if ((ROLE_LEVEL[user.role] || 0) < 2) return res.status(403).json({ error: 'Manager access required' });
    req.user = user;
    req.roleLevel = ROLE_LEVEL[user.role];
    next();
  } catch { res.status(401).json({ error: 'Invalid token' }); }
}

// Admin only (staff management, settings)
function superAdminMiddleware(req, res, next) {
  const token = req.session?.token || req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const user = jwt.verify(token, SECRET);
    if (user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    req.user = user;
    next();
  } catch { res.status(401).json({ error: 'Invalid token' }); }
}

module.exports = { authMiddleware, adminMiddleware, managerMiddleware, superAdminMiddleware, SECRET };
