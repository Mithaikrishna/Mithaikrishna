const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { query, run } = require('../database');

// Create reset tokens table
try {
  run(`CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    token TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    used INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
} catch(e) {}

// Request password reset
router.post('/forgot', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.json({ error: 'Email required' });
    const users = query('SELECT * FROM users WHERE email = ?', [email]);
    if (!users.length) return res.json({ success: true, message: 'If this email exists, a reset link has been sent.' });

    // Generate token
    const token = Math.random().toString(36).substring(2) + Date.now().toString(36) + Math.random().toString(36).substring(2);
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    // Delete old tokens for this email
    run('DELETE FROM password_resets WHERE email = ?', [email]);
    run('INSERT INTO password_resets (email, token, expires_at) VALUES (?,?,?)', [email, token, expires]);

    // Send email
    const resetLink = `http://localhost:3000/reset-password?token=${token}`;
    try {
      const mailer = require('../mailer');
      const { sendPasswordReset } = mailer;
      if (sendPasswordReset) await sendPasswordReset(email, users[0].name, resetLink);
    } catch(e) { console.log('Email not sent:', e.message); }

    console.log('Reset link for', email, ':', resetLink);
    res.json({ success: true, message: 'Reset link sent! Check your email.', dev_link: resetLink });
  } catch(e) {
    res.json({ error: e.message });
  }
});

// Verify token
router.get('/verify/:token', (req, res) => {
  const resets = query('SELECT * FROM password_resets WHERE token=? AND used=0', [req.params.token]);
  if (!resets.length) return res.json({ valid: false, error: 'Invalid or expired link' });
  const reset = resets[0];
  if (new Date(reset.expires_at) < new Date()) {
    run('DELETE FROM password_resets WHERE id=?', [reset.id]);
    return res.json({ valid: false, error: 'Reset link has expired. Please request a new one.' });
  }
  res.json({ valid: true, email: reset.email });
});

// Reset password
router.post('/reset', (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) return res.json({ error: 'Token and password required' });
    if (password.length < 6) return res.json({ error: 'Password must be at least 6 characters' });
    const resets = query('SELECT * FROM password_resets WHERE token=? AND used=0', [token]);
    if (!resets.length) return res.json({ error: 'Invalid or expired reset link' });
    const reset = resets[0];
    if (new Date(reset.expires_at) < new Date()) return res.json({ error: 'Reset link expired. Please request a new one.' });
    const hash = bcrypt.hashSync(password, 10);
    run('UPDATE users SET password=? WHERE email=?', [hash, reset.email]);
    run('UPDATE password_resets SET used=1 WHERE id=?', [reset.id]);
    res.json({ success: true, message: 'Password reset successfully! You can now login.' });
  } catch(e) {
    res.json({ error: e.message });
  }
});

// Admin forgot password — sends link to /admin/login?token=xxx
router.post('/admin-forgot', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.json({ error: 'Email required' });
    const users = query("SELECT * FROM users WHERE email=? AND role IN ('admin','manager','staff')", [email]);
    const staff = !users.length ? query("SELECT * FROM staff WHERE email=? AND is_active=1", [email]) : [];
    const record = users[0] || staff[0];
    if (!record) return res.json({ success: true }); // Don't reveal if email exists
    const token = Math.random().toString(36).substring(2) + Date.now().toString(36) + Math.random().toString(36).substring(2);
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    run('DELETE FROM password_resets WHERE email=?', [email]);
    run('INSERT INTO password_resets (email,token,expires_at) VALUES (?,?,?)', [email, token, expires]);
    const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const resetLink = `${appUrl}/admin/login?token=${token}`;
    try { const { sendPasswordReset } = require('../mailer'); await sendPasswordReset(email, record.name, resetLink); } catch(e) {}
    console.log('Admin reset link:', resetLink);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

module.exports = router;
