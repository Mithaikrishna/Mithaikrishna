const express = require('express');
const router = express.Router();
const { query, run } = require('../database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

router.get('/profile', authMiddleware, (req, res) => {
  let users = query('SELECT id, name, email, phone, address, role, created_at FROM users WHERE id = ?', [req.user.id]);
  // Fallback by email if not found (e.g. staff token)
  if (!users.length && req.user.email) {
    users = query('SELECT id, name, email, phone, address, role, created_at FROM users WHERE email = ?', [req.user.email]);
  }
  if (users.length) res.json(users[0]);
  else res.json(req.user); // return token data as fallback
});

router.put('/profile', authMiddleware, (req, res) => {
  const { name, phone, address } = req.body;
  run('UPDATE users SET name=?, phone=?, address=? WHERE id=?', [name, phone, address, req.user.id]);
  res.json({ success: true });
});

// Admin
router.get('/all', adminMiddleware, (req, res) => {
  res.json(query('SELECT id, name, email, phone, address, role, created_at FROM users ORDER BY created_at DESC'));
});

// Contact form
router.post('/contact', (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  if (!name || !email || !message) return res.json({ error: 'Name, email and message are required' });
  try {
    run('INSERT INTO contacts (name, email, phone, message) VALUES (?,?,?,?)',
      [name, email, phone || '', `[${subject||'general'}] ${message}`]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

router.get('/contacts', adminMiddleware, (req, res) => {
  res.json(query('SELECT * FROM contacts ORDER BY created_at DESC'));
});

// Admin stats
router.get('/stats', adminMiddleware, (req, res) => {
  const totalOrders = query('SELECT COUNT(*) as cnt FROM orders')[0].cnt;
  const totalRevenue = query("SELECT SUM(total_amount) as rev FROM orders WHERE status != 'cancelled'")[0].rev || 0;
  const totalUsers = query("SELECT COUNT(*) as cnt FROM users WHERE role = 'customer'")[0].cnt;
  const pendingOrders = query("SELECT COUNT(*) as cnt FROM orders WHERE status = 'pending'")[0].cnt;
  const recentOrders = query('SELECT o.*, u.name as customer_name, u.email FROM orders o LEFT JOIN users u ON o.user_id = u.id ORDER BY o.created_at DESC LIMIT 5');
  // Attach items to each recent order
  recentOrders.forEach(order => {
    order.items = query(`SELECT oi.*, p.name FROM order_items oi JOIN products p ON oi.product_id=p.id WHERE oi.order_id=?`, [order.id]);
  });
  res.json({ totalOrders, totalRevenue, totalUsers, pendingOrders, recentOrders });
});

// Revenue chart data
router.get('/revenue', adminMiddleware, (req, res) => {
  const daily = query(`
    SELECT DATE(created_at) as date, 
           COUNT(*) as orders, 
           SUM(total_amount) as revenue
    FROM orders 
    WHERE status != 'cancelled' 
    AND created_at >= DATE('now', '-30 days')
    GROUP BY DATE(created_at)
    ORDER BY date ASC
  `);
  const byCategory = query(`
    SELECT c.name as category, SUM(oi.price * oi.quantity) as revenue
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    JOIN categories c ON p.category_id = c.id
    JOIN orders o ON oi.order_id = o.id
    WHERE o.status != 'cancelled'
    GROUP BY c.name
    ORDER BY revenue DESC
  `);
  const topProducts = query(`
    SELECT p.name, SUM(oi.quantity) as total_sold, SUM(oi.price * oi.quantity) as revenue
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    JOIN orders o ON oi.order_id = o.id
    WHERE o.status != 'cancelled'
    GROUP BY p.name
    ORDER BY total_sold DESC
    LIMIT 5
  `);
  res.json({ daily, byCategory, topProducts });
});

// Low stock alerts
router.get('/low-stock', adminMiddleware, (req, res) => {
  const threshold = parseInt(req.query.threshold) || 20;
  const products = query(`
    SELECT p.*, c.name as category_name 
    FROM products p LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.stock <= ? AND p.is_available = 1
    ORDER BY p.stock ASC`, [threshold]);
  res.json(products);
});

// Update stock
router.put('/stock/:id', adminMiddleware, (req, res) => {
  const { stock } = req.body;
  run('UPDATE products SET stock = ? WHERE id = ?', [stock, req.params.id]);
  res.json({ success: true });
});

// Change password
router.put('/change-password', authMiddleware, (req, res) => {
  const bcrypt = require('bcryptjs');
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) return res.json({ error: 'Both passwords required' });
  if (new_password.length < 6) return res.json({ error: 'New password must be at least 6 characters' });
  const users = query('SELECT * FROM users WHERE id=?', [req.user.id]);
  if (!users.length) return res.json({ error: 'User not found' });
  if (!bcrypt.compareSync(current_password, users[0].password)) return res.json({ error: 'Current password is incorrect' });
  run('UPDATE users SET password=? WHERE id=?', [bcrypt.hashSync(new_password, 10), req.user.id]);
  res.json({ success: true });
});

module.exports = router;
