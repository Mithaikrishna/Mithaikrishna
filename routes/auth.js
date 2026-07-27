const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, run } = require('../database');
const { SECRET } = require('../middleware/auth');

router.post('/register', async (req, res) => {
  try {
    console.log('Register body:', req.body);
    const { name, email, phone, password, address } = req.body;
    if (!name || !email || !password) {
      return res.json({ error: 'Name, email and password are required' });
    }
    if (password.length < 6) {
      return res.json({ error: 'Password must be at least 6 characters' });
    }
    const existing = query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) {
      return res.json({ error: 'Email already registered. Please log in instead.' });
    }
    const hash = bcrypt.hashSync(password, 10);
    run('INSERT INTO users (name, email, phone, password, address, role) VALUES (?,?,?,?,?,?)',
      [name, email, phone || '', hash, address || '', 'customer']);
    const newUser = query('SELECT * FROM users WHERE email = ?', [email]);
    if (!newUser.length) return res.json({ error: 'Registration failed. Please try again.' });
    const user = newUser[0];
    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, role: user.role },
      SECRET,
      { expiresIn: '7d' }
    );
    console.log('User registered and logged in:', user.id);
    return res.json({
      success: true,
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone }
    });
  } catch (e) {
    console.error('Register error:', e);
    return res.json({ error: e.message });
  }
});

router.post('/login', (req, res) => {
  try {
    console.log('Login body:', req.body);
    const { email, password } = req.body;
    if (!email || !password) return res.json({ error: 'Email and password required' });

    // Check users table first
    const users = query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length) {
      const user = users[0];
      if (!bcrypt.compareSync(password, user.password)) return res.json({ error: 'Invalid email or password' });
      const token = jwt.sign(
        { id: user.id, email: user.email, name: user.name, role: user.role, source: 'users' },
        SECRET, { expiresIn: '7d' }
      );
      req.session.token = token;
      return res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    }

    // Check staff table (staff members added from admin panel)
    const staffMembers = query('SELECT * FROM staff WHERE email = ? AND is_active = 1', [email]);
    if (staffMembers.length) {
      const staff = staffMembers[0];
      if (!bcrypt.compareSync(password, staff.password)) return res.json({ error: 'Invalid email or password' });
      const token = jwt.sign(
        { id: staff.id, email: staff.email, name: staff.name, role: staff.role, source: 'staff' },
        SECRET, { expiresIn: '7d' }
      );
      req.session.token = token;
      return res.json({ success: true, token, user: { id: staff.id, name: staff.name, email: staff.email, role: staff.role } });
    }

    return res.json({ error: 'Invalid email or password' });
  } catch (e) {
    console.error('Login error:', e);
    return res.json({ error: e.message });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy();
  res.clearCookie('mk_admin_token');
  res.json({ success: true });
});

// Admin login — sets HttpOnly cookie for server-side /admin page guard
router.post('/admin-login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.json({ error: 'Email and password required' });

    const users = query('SELECT * FROM users WHERE email = ?', [email]);
    const staffMembers = query('SELECT * FROM staff WHERE email = ? AND is_active = 1', [email]);
    const ADMIN_ROLES = ['admin','manager','staff'];
    // A customer account must never block a valid staff/admin login sharing the same email
    let record = null;
    if (staffMembers[0] && ADMIN_ROLES.includes(staffMembers[0].role)) record = staffMembers[0];
    else if (users[0] && ADMIN_ROLES.includes(users[0].role)) record = users[0];
    else record = staffMembers[0] || users[0];

    if (!record) return res.json({ error: 'Invalid email or password' });
    if (!bcrypt.compareSync(password, record.password)) return res.json({ error: 'Invalid email or password' });
    if (!['admin','manager','staff'].includes(record.role)) return res.json({ error: 'Access denied. Admin only.' });

    const token = jwt.sign(
      { id: record.id, email: record.email, name: record.name, role: record.role },
      SECRET, { expiresIn: '8h' }
    );

    // Set HttpOnly cookie — JS can't read this, only server can verify it
    res.cookie('mk_admin_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 8 * 60 * 60 * 1000 // 8 hours
    });

    return res.json({ success: true, token, user: { id: record.id, name: record.name, email: record.email, role: record.role } });
  } catch(e) {
    console.error('Admin login error:', e);
    return res.json({ error: e.message });
  }
});

module.exports = router;
