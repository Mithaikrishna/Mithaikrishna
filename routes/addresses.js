const express = require('express');
const router = express.Router();
const { query, run } = require('../database');
const { authMiddleware } = require('../middleware/auth');

try { run(`CREATE TABLE IF NOT EXISTS saved_addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL, label TEXT DEFAULT 'Home',
  address TEXT NOT NULL, phone TEXT,
  is_default INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`); } catch(e) {}

router.get('/', authMiddleware, (req, res) => {
  res.json(query('SELECT * FROM saved_addresses WHERE user_id=? ORDER BY is_default DESC, id DESC', [req.user.id]));
});

router.post('/', authMiddleware, (req, res) => {
  try {
    const { label, address, phone, is_default } = req.body;
    if (!address) return res.json({ error: 'Address required' });
    if (is_default) run('UPDATE saved_addresses SET is_default=0 WHERE user_id=?', [req.user.id]);
    run('INSERT INTO saved_addresses (user_id,label,address,phone,is_default) VALUES (?,?,?,?,?)',
      [req.user.id, label||'Home', address, phone||'', is_default?1:0]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

router.put('/:id', authMiddleware, (req, res) => {
  try {
    const { label, address, phone, is_default } = req.body;
    if (is_default) run('UPDATE saved_addresses SET is_default=0 WHERE user_id=?', [req.user.id]);
    run('UPDATE saved_addresses SET label=?,address=?,phone=?,is_default=? WHERE id=? AND user_id=?',
      [label||'Home', address, phone||'', is_default?1:0, req.params.id, req.user.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

router.delete('/:id', authMiddleware, (req, res) => {
  run('DELETE FROM saved_addresses WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

router.put('/:id/default', authMiddleware, (req, res) => {
  run('UPDATE saved_addresses SET is_default=0 WHERE user_id=?', [req.user.id]);
  run('UPDATE saved_addresses SET is_default=1 WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

module.exports = router;
