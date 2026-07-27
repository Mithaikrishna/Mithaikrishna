const express = require('express');
const router = express.Router();
const { query, run } = require('../database');
const { authMiddleware, adminMiddleware, SECRET } = require('../middleware/auth');
const jwt = require('jsonwebtoken');

async function sendEmails(order, items) {
  try {
    const mailer = require('../mailer');
    if (order.email) await mailer.sendOrderConfirmation(order, items, order.email).catch(e => console.log('Email err:', e.message));
    await mailer.sendAdminNewOrder(order, items).catch(e => console.log('Admin email err:', e.message));
  } catch(e) { console.log('Mailer not available:', e.message); }
}

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { items, delivery_address, phone, payment_method, notes, coupon_code, discount_amount, delivery_fee, final_total } = req.body;
    if (!items || !items.length) return res.json({ error: 'No items in cart' });

    // Always resolve to users table ID — if staff/admin login, find their users table entry by email
    let userId = req.user.id;
    if (req.user.source === 'staff') {
      const userRow = query('SELECT id FROM users WHERE email=?', [req.user.email]);
      if (userRow.length) {
        userId = userRow[0].id;
      } else {
        // Create a customer account for this email if doesn't exist
        const bcrypt = require('bcryptjs');
        run('INSERT INTO users (name, email, phone, password, role) VALUES (?,?,?,?,?)',
          [req.user.name, req.user.email, phone || '', bcrypt.hashSync('changeme123', 10), 'customer']);
        const newRow = query('SELECT id FROM users WHERE email=?', [req.user.email]);
        if (newRow.length) userId = newRow[0].id;
      }
    }

    const total = items.reduce((s, i) => s + (i.price * i.quantity), 0);
    const finalTotal = final_total || total;

    run('INSERT INTO orders (user_id, total_amount, delivery_address, phone, payment_method, notes, coupon_code, discount_amount, delivery_fee) VALUES (?,?,?,?,?,?,?,?,?)',
      [userId, finalTotal, delivery_address, phone, payment_method || 'upi', notes || '', coupon_code || '', discount_amount || 0, delivery_fee || 0]);
    const newOrder = query('SELECT id FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 1', [userId]);
    const orderId = newOrder[0].id;

    items.forEach(item => {
      run('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?,?,?,?)',
        [orderId, item.product_id, item.quantity, item.price]);
    });

    // Get full order for email
    const fullOrder = query(`
      SELECT o.*, u.name as customer_name, u.email, u.phone as customer_phone
      FROM orders o JOIN users u ON o.user_id = u.id WHERE o.id = ?`, [orderId]);
    const orderItems = query(`
      SELECT oi.*, p.name, p.weight FROM order_items oi
      JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?`, [orderId]);
    if (fullOrder.length) sendEmails(fullOrder[0], orderItems); // fire-and-forget

    res.json({ success: true, order_id: orderId });
  } catch(e) {
    console.error('Order error:', e);
    res.json({ error: e?.message || String(e) || 'Failed to place order. Please try again.' });
  }
});

router.get('/my', authMiddleware, (req, res) => {
  try {
    let orders = [];

    // Primary: match by user_id (standard customer login)
    if (req.user.source !== 'staff') {
      orders = query('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC', [req.user.id]);
    }

    // Fallback 1: match by email via users table
    if (!orders.length && req.user.email) {
      const userRow = query('SELECT id FROM users WHERE email=?', [req.user.email]);
      if (userRow.length) {
        orders = query('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC', [userRow[0].id]);
      }
    }

    // Fallback 2: match by phone in orders table (handles re-registration)
    if (!orders.length) {
      const userFull = query('SELECT id, phone FROM users WHERE email=?', [req.user.email || '']);
      const phone = (userFull[0] || {}).phone || req.user.phone || '';
      if (phone) {
        orders = query("SELECT * FROM orders WHERE phone=? ORDER BY created_at DESC", [phone]);
        // Auto-fix: link these orders to the current user_id for future
        if (orders.length && userFull.length) {
          orders.forEach(o => {
            if (o.user_id !== userFull[0].id) {
              try { run('UPDATE orders SET user_id=? WHERE id=?', [userFull[0].id, o.id]); } catch(e2) {}
            }
          });
        }
      }
    }

    // Attach items to each order
    orders.forEach(order => {
      order.items = query(`
        SELECT oi.*, p.name, p.weight, p.image FROM order_items oi
        JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?`, [order.id]);
    });

    res.json(orders);
  } catch(e) {
    console.error('orders/my error:', e.message);
    res.json([]);
  }
});

router.get('/all', adminMiddleware, (req, res) => {
  try {
    const orders = query(`
      SELECT o.*, u.name as customer_name, u.email as customer_email, u.phone as customer_phone
      FROM orders o 
      LEFT JOIN users u ON o.user_id = u.id 
      ORDER BY o.created_at DESC`);
    orders.forEach(order => {
      order.items = query(`
        SELECT oi.*, p.name, p.weight FROM order_items oi 
        JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?`, [order.id]);
      // Use customer info from user table, fallback to order phone
      if (!order.customer_name) order.customer_name = 'Guest';
    });
    res.json(orders);
  } catch(e) { console.error(e); res.json([]); }
});

router.post('/:id/resend-email', adminMiddleware, async (req, res) => {
  try {
    const rows = query(`
      SELECT o.*, u.name as customer_name, u.email as customer_email
      FROM orders o LEFT JOIN users u ON o.user_id = u.id
      WHERE o.id = ?`, [req.params.id]);
    if (!rows.length) return res.json({ error: 'Order not found' });
    const order = rows[0];
    const toEmail = order.customer_email;
    if (!toEmail) return res.json({ error: 'No email on file for this customer' });
    const items = query(`
      SELECT oi.*, p.name, p.weight FROM order_items oi
      JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?`, [order.id]);

    const mailer = require('../mailer');
    if (order.status === 'confirmed') {
      await mailer.sendOrderConfirmation(order, items, toEmail);
    } else {
      // preparing / out_for_delivery / delivered / cancelled all use the status template
      await mailer.sendStatusUpdate(order, toEmail);
    }
    res.json({ success: true, sentTo: toEmail });
  } catch(e) { console.error('resend-email error:', e.message); res.json({ error: e.message }); }
});

router.put('/:id/status', adminMiddleware, async (req, res) => {
  try {
    const { status, tracking_number, courier, notes } = req.body;
    const valid = ['pending','confirmed','preparing','out_for_delivery','delivered','cancelled'];
    if (!valid.includes(status)) return res.json({ error: 'Invalid status' });
    // Update status + optional tracking info
    run(`UPDATE orders SET status=?, tracking_number=COALESCE(?,tracking_number), courier=COALESCE(?,courier), updated_at=CURRENT_TIMESTAMP WHERE id=?`,
      [status, tracking_number || null, courier || null, req.params.id]);
    res.json({ success: true });
    // Fire email in background
    const fullOrder = query(`SELECT o.*, u.name as customer_name, u.email FROM orders o LEFT JOIN users u ON o.user_id = u.id WHERE o.id = ?`, [req.params.id]);
    if (fullOrder.length && fullOrder[0].email) {
      try {
        const mailer = require('../mailer');
        mailer.sendStatusUpdate(fullOrder[0], fullOrder[0].email).catch(e => console.log('Status email err:', e.message));
      } catch(e) {}
    }
  } catch(e) { res.json({ error: e.message }); }
});

// Public order tracking by order ID (no auth needed — just order ID)
router.get('/track/:id', (req, res) => {
  try {
    const order = query(`
      SELECT o.id, o.user_id, o.status, o.total_amount, o.delivery_address, o.phone,
             o.payment_method, o.tracking_number, o.courier,
             o.coupon_code, o.discount_amount, o.created_at, o.updated_at,
             u.name as customer_name
      FROM orders o LEFT JOIN users u ON o.user_id = u.id
      WHERE o.id = ?`, [req.params.id]);
    if (!order.length) return res.json({ error: 'Order not found' });
    const ord = order[0];

    const items = query(`
      SELECT oi.*, p.name, p.weight, p.image FROM order_items oi
      JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?`, [req.params.id]);
    res.json({ ...ord, items });
  } catch(e) { res.json({ error: e.message }); }
});

module.exports = router;
