const express = require('express');
const router = express.Router();
const { query, run } = require('../database');
const { adminMiddleware, superAdminMiddleware } = require('../middleware/auth');
const bcrypt = require('bcryptjs');

// ── COUPONS ──
router.get('/coupons', (req, res) => {
  try { res.json(query('SELECT * FROM coupons ORDER BY created_at DESC')); } catch(e) { res.json([]); }
});
// Public fallback for admin panel
router.get('/coupons-list', (req, res) => {
  try { res.json(query('SELECT * FROM coupons ORDER BY created_at DESC')); } catch(e) { res.json([]); }
});
router.post('/coupons', adminMiddleware, (req, res) => {
  try {
    const { code, discount_type, discount_value, min_order, max_uses, expires_at, description } = req.body;
    if (!code || !discount_value) return res.json({ error: 'Code and value required' });
    run('INSERT INTO coupons (code,discount_type,discount_value,min_order,description,is_active) VALUES (?,?,?,?,?,1)',
      [code.toUpperCase(), discount_type||'percent', discount_value, min_order||0, description||'']);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});
// Validate coupon (customer-facing) - MUST be before /:id routes to avoid Express matching "validate" as an id
router.post('/coupons/validate', (req, res) => {
  try {
    const { code, order_total } = req.body;
    const coupons = query('SELECT * FROM coupons WHERE code=? AND is_active=1', [code?.toUpperCase()]);
    if (!coupons.length) return res.json({ valid: false, error: 'Invalid coupon code' });
    const c = coupons[0];
    if (c.min_order && order_total < c.min_order) return res.json({ valid: false, error: `Minimum order ₹${c.min_order} required` });
    const discount = c.discount_type === 'percent' ? Math.round(order_total * c.discount_value / 100) : c.discount_value;
    res.json({ valid: true, discount, type: c.discount_type, value: c.discount_value, code: c.code });
  } catch(e) { res.json({ valid: false, error: e.message }); }
});
router.put('/coupons/:id', adminMiddleware, (req, res) => {
  try {
    const { code, discount_type, discount_value, min_order, description, is_active } = req.body;
    run('UPDATE coupons SET code=?,discount_type=?,discount_value=?,min_order=?,description=?,is_active=? WHERE id=?',
      [code, discount_type, discount_value, min_order||0, description||'', is_active?1:0, req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});
router.delete('/coupons/:id', adminMiddleware, (req, res) => {
  run('DELETE FROM coupons WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// ── SUPPORT TICKETS ──
router.get('/tickets', (req, res) => {
  try { res.json(query('SELECT * FROM support_tickets ORDER BY created_at DESC')); } catch(e) { res.json([]); }
});
router.post('/tickets', (req, res) => {
  try {
    const { name, email, phone, subject, message, user_id } = req.body;
    if (!subject || !message) return res.json({ error: 'Subject and message required' });
    run('INSERT INTO support_tickets (user_id,name,email,phone,subject,message) VALUES (?,?,?,?,?,?)',
      [user_id||null, name||'', email||'', phone||'', subject, message]);

    // Initialize messages thread with first customer message
    const newTicket = query('SELECT id FROM support_tickets WHERE user_id=? ORDER BY id DESC LIMIT 1', [user_id||null]);
    if (newTicket.length) {
      const msgs = [{ from:'customer', text:message, time:new Date().toISOString() }];
      run('UPDATE support_tickets SET messages=? WHERE id=?', [JSON.stringify(msgs), newTicket[0].id]);
    }

    res.json({ success: true, message: 'Support ticket created! We will respond within 24 hours.' });
  } catch(e) { res.json({ error: e.message }); }
});

// Customer adds follow-up message to existing ticket
router.post('/tickets/:id/reply', require('../middleware/auth').authMiddleware, (req, res) => {
  try {
    const { message } = req.body;
    if (!message) return res.json({ error: 'Message required' });
    const ticket = query('SELECT * FROM support_tickets WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    if (!ticket.length) return res.json({ error: 'Ticket not found' });
    const msgs = JSON.parse(ticket[0].messages || '[]');
    msgs.push({ from:'customer', text:message, time:new Date().toISOString() });
    run('UPDATE support_tickets SET messages=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
      [JSON.stringify(msgs), 'open', req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

router.put('/tickets/:id', adminMiddleware, async (req, res) => {
  try {
    const { status, priority, reply } = req.body;

    // Add admin reply to messages thread
    if (reply) {
      const ticket = query('SELECT messages FROM support_tickets WHERE id=?', [req.params.id]);
      if (ticket.length) {
        const msgs = JSON.parse(ticket[0].messages || '[]');
        // Remove old admin reply if exists at end, add new one
        msgs.push({ from:'admin', text:reply, time:new Date().toISOString() });
        run('UPDATE support_tickets SET messages=? WHERE id=?', [JSON.stringify(msgs), req.params.id]);
      }
    }

    run('UPDATE support_tickets SET status=?,priority=?,reply=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',
      [status||'open', priority||'normal', reply||'', req.params.id]);

    // Send email to customer if admin wrote a reply
    const ticket = query('SELECT * FROM support_tickets WHERE id=?', [req.params.id]);
    if (reply && ticket.length && ticket[0].email) {
      try {
        const mailer = require('../mailer');
        if (mailer.sendTicketReply) {
          mailer.sendTicketReply(ticket[0], reply).catch(e => console.log('Ticket email err:', e.message));
        }
      } catch(e) { console.log('Mailer load err:', e.message); }
    }

    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

// ── BANNERS ──
try { run("ALTER TABLE banners ADD COLUMN image TEXT DEFAULT ''"); } catch(e) {}
router.get('/banners', (req, res) => {
  try { res.json(query('SELECT * FROM banners WHERE is_active=1 ORDER BY position ASC')); } catch(e) { res.json([]); }
});
router.get('/banners/all', (req, res) => {
  try { res.json(query('SELECT * FROM banners ORDER BY position ASC')); } catch(e) { res.json([]); }
});
router.post('/banners', adminMiddleware, (req, res) => {
  try {
    const { title, subtitle, badge, cta_text, cta_link, bg_color, emoji, image, position } = req.body;
    run('INSERT INTO banners (title,subtitle,badge,cta_text,cta_link,bg_color,emoji,image,position) VALUES (?,?,?,?,?,?,?,?,?)',
      [title, subtitle||'', badge||'', cta_text||'Shop Now', cta_link||'/shop', bg_color||'slide-1', emoji||'🍬', image||'', position||0]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});
router.put('/banners/:id', adminMiddleware, (req, res) => {
  try {
    const { title, subtitle, badge, cta_text, cta_link, bg_color, emoji, image, position, is_active } = req.body;
    run('UPDATE banners SET title=?,subtitle=?,badge=?,cta_text=?,cta_link=?,bg_color=?,emoji=?,image=?,position=?,is_active=? WHERE id=?',
      [title, subtitle||'', badge||'', cta_text, cta_link, bg_color, emoji||'🍬', image||'', position||0, is_active?1:0, req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});
router.delete('/banners/:id', adminMiddleware, (req, res) => {
  run('DELETE FROM banners WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// ── FAQs ──
router.get('/faqs', (req, res) => {
  try { res.json(query('SELECT * FROM faqs WHERE is_active=1 ORDER BY position ASC')); } catch(e) { res.json([]); }
});
router.get('/faqs/all', (req, res) => {
  try { res.json(query('SELECT * FROM faqs ORDER BY position ASC')); } catch(e) { res.json([]); }
});
router.post('/faqs', adminMiddleware, (req, res) => {
  try {
    const { question, answer, category, position } = req.body;
    if (!question || !answer) return res.json({ error: 'Question and answer required' });
    run('INSERT INTO faqs (question,answer,category,position) VALUES (?,?,?,?)',
      [question, answer, category||'general', position||0]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});
router.put('/faqs/:id', adminMiddleware, (req, res) => {
  try {
    const { question, answer, category, position, is_active } = req.body;
    run('UPDATE faqs SET question=?,answer=?,category=?,position=?,is_active=? WHERE id=?',
      [question, answer, category||'general', position||0, is_active?1:0, req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});
router.delete('/faqs/:id', adminMiddleware, (req, res) => {
  run('DELETE FROM faqs WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

// ── SHIPPING ──
router.get('/shipping', (req, res) => {
  try { res.json(query('SELECT * FROM shipping_methods WHERE is_active=1')); } catch(e) { res.json([]); }
});
router.get('/shipping/all', (req, res) => {
  try { res.json(query('SELECT * FROM shipping_methods ORDER BY price ASC')); } catch(e) { res.json([]); }
});
router.post('/shipping', adminMiddleware, (req, res) => {
  try {
    const { name, description, price, min_days, max_days, free_above } = req.body;
    run('INSERT INTO shipping_methods (name,description,price,min_days,max_days,free_above) VALUES (?,?,?,?,?,?)',
      [name, description||'', price||0, min_days||1, max_days||3, free_above||0]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});
router.put('/shipping/:id', adminMiddleware, (req, res) => {
  try {
    const { name, description, price, min_days, max_days, free_above, is_active } = req.body;
    run('UPDATE shipping_methods SET name=?,description=?,price=?,min_days=?,max_days=?,free_above=?,is_active=? WHERE id=?',
      [name, description||'', price||0, min_days||1, max_days||3, free_above||0, is_active?1:0, req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

// ── REFUNDS ──
router.get('/refunds', (req, res) => {
  try {
    const refunds = query(`SELECT r.*, o.total_amount as order_amount, u.name as customer_name, u.email
      FROM refunds r LEFT JOIN orders o ON r.order_id=o.id LEFT JOIN users u ON o.user_id=u.id
      ORDER BY r.created_at DESC`);
    res.json(refunds);
  } catch(e) { res.json([]); }
});
router.post('/refunds', adminMiddleware, (req, res) => {
  try {
    const { order_id, amount, reason, notes } = req.body;
    run('INSERT INTO refunds (order_id,amount,reason,notes) VALUES (?,?,?,?)',
      [order_id, amount, reason||'', notes||'']);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});
router.put('/refunds/:id', adminMiddleware, (req, res) => {
  try {
    const { status, notes } = req.body;
    run('UPDATE refunds SET status=?,notes=? WHERE id=?', [status, notes||'', req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

// ── STAFF/ROLES ──
router.get('/staff', (req, res) => {
  try { res.json(query('SELECT id,name,email,role,is_active,created_at FROM staff ORDER BY created_at DESC')); } catch(e) { res.json([]); }
});
router.post('/staff', superAdminMiddleware, (req, res) => {
  try {
    const { name, email, password, role, permissions } = req.body;
    if (!name || !email || !password) return res.json({ error: 'Name, email and password required' });
    const existing = query('SELECT id FROM staff WHERE email=?', [email]);
    if (existing.length) return res.json({ error: 'Email already exists' });
    const hash = bcrypt.hashSync(password, 10);
    run('INSERT INTO staff (name,email,password,role,permissions,is_active) VALUES (?,?,?,?,?,1)',
      [name, email, hash, role||'staff', JSON.stringify(permissions||{})]);
    res.json({ success: true });
  } catch(e) { console.error('Staff error:',e); res.json({ error: e.message }); }
});
router.put("/staff/:id", superAdminMiddleware, (req, res) => {
  try {
    const { name, role, is_active, permissions } = req.body;
    run('UPDATE staff SET name=?,role=?,is_active=?,permissions=? WHERE id=?',
      [name||'', role||'staff', is_active?1:0, JSON.stringify(permissions||{}), req.params.id]);
    res.json({ success: true });
  } catch(e) { console.error('Staff put error:',e); res.json({ error: e.message }); }
});
router.delete("/staff/:id", superAdminMiddleware, (req, res) => {
  try {
    run('DELETE FROM staff WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

// ── TRACKING ──
router.put('/orders/:id/tracking', adminMiddleware, (req, res) => {
  try {
    const { tracking_number, courier, shipping_method } = req.body;
    run('UPDATE orders SET tracking_number=?,courier=?,shipping_method=? WHERE id=?',
      [tracking_number||'', courier||'', shipping_method||'standard', req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

// ── REPORTS ──
router.get('/reports/sales', adminMiddleware, (req, res) => {
  try {
    const { from, to } = req.query;
    let conditions = ["status != 'cancelled'"];
    let joinConditions = ["o.status != 'cancelled'"];
    const params = [], joinParams = [];
    if (from) { conditions.push('DATE(created_at) >= ?'); params.push(from); joinConditions.push('DATE(o.created_at) >= ?'); joinParams.push(from); }
    if (to)   { conditions.push('DATE(created_at) <= ?'); params.push(to);   joinConditions.push('DATE(o.created_at) <= ?'); joinParams.push(to); }
    const where = 'WHERE ' + conditions.join(' AND ');
    const joinWhere = 'WHERE ' + joinConditions.join(' AND ');

    const daily = query(`SELECT DATE(created_at) as date, COUNT(*) as orders, SUM(total_amount) as revenue FROM orders ${where} GROUP BY DATE(created_at) ORDER BY date DESC LIMIT 30`, params);
    const topProducts = query(`SELECT p.name, SUM(oi.quantity) as sold, SUM(oi.price*oi.quantity) as revenue FROM order_items oi JOIN products p ON oi.product_id=p.id JOIN orders o ON oi.order_id=o.id ${joinWhere} GROUP BY p.name ORDER BY revenue DESC LIMIT 10`, joinParams);
    const summaryResult = query(`SELECT COUNT(*) as total_orders, COALESCE(SUM(total_amount),0) as total_revenue, COALESCE(AVG(total_amount),0) as avg_order FROM orders ${where}`, params);
    const summary = summaryResult[0] || { total_orders:0, total_revenue:0, avg_order:0 };

    // Category-wise revenue breakdown
    const byCategory = query(`SELECT c.name as category, SUM(oi.quantity) as sold, SUM(oi.price*oi.quantity) as revenue
      FROM order_items oi JOIN products p ON oi.product_id=p.id LEFT JOIN categories c ON p.category_id=c.id
      JOIN orders o ON oi.order_id=o.id ${joinWhere} GROUP BY c.name ORDER BY revenue DESC`, joinParams);

    // Payment method breakdown
    const byPayment = query(`SELECT payment_method, COUNT(*) as orders, SUM(total_amount) as revenue FROM orders ${where} GROUP BY payment_method ORDER BY revenue DESC`, params);

    res.json({ daily, topProducts, summary, byCategory, byPayment });
  } catch(e) {
    console.error('Reports error:', e.message);
    res.json({ daily:[], topProducts:[], summary:{ total_orders:0, total_revenue:0, avg_order:0 }, byCategory:[], byPayment:[] });
  }
});


// ── SITE SETTINGS (Announcement Bar + Popup) ──
router.get('/settings', (req, res) => {
  try {
    const rows = query('SELECT key, value FROM site_settings');
    const settings = {};
    rows.forEach(r => settings[r.key] = r.value);
    res.json({ success: true, settings });
  } catch(e) { res.json({ error: e.message }); }
});

router.put('/settings', adminMiddleware, (req, res) => {
  try {
    const updates = req.body;
    Object.entries(updates).forEach(([key, value]) => {
      const exists = query('SELECT key FROM site_settings WHERE key=?', [key]);
      if (exists.length) {
        run('UPDATE site_settings SET value=?, updated_at=CURRENT_TIMESTAMP WHERE key=?', [String(value), key]);
      } else {
        run('INSERT INTO site_settings (key, value) VALUES (?,?)', [key, String(value)]);
      }
    });
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

// Public endpoint - no auth needed (used by homepage)
router.get('/settings/public', (req, res) => {
  try {
    const rows = query('SELECT key, value FROM site_settings');
    const settings = {};
    rows.forEach(r => settings[r.key] = r.value);
    res.json(settings);
  } catch(e) { res.json({}); }
});

// Customer: get their own tickets by user_id
router.get('/tickets/my', require('../middleware/auth').authMiddleware, (req, res) => {
  try {
    const tickets = query(
      'SELECT id, subject, message, status, priority, reply, messages, created_at, updated_at FROM support_tickets WHERE user_id=? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json(tickets);
  } catch(e) { res.json([]); }
});

// Public pincode availability check
router.get('/zones/check', (req, res) => {
  try {
    const pincode = req.query.pincode;
    if (!pincode) return res.json({ available: false });
    const zone = query('SELECT * FROM delivery_zones WHERE pincode=? AND is_active=1', [pincode]);
    if (zone.length) {
      res.json({
        available: true,
        area: zone[0].area || zone[0].area_name,
        city: zone[0].city||'',
        state: zone[0].state||'Andhra Pradesh',
        delivery_time: zone[0].delivery_time||'',
        min_order: zone[0].min_order||0,
        delivery_fee: zone[0].delivery_fee||0
      });
    } else {
      res.json({ available: false });
    }
  } catch(e) { res.json({ available: false }); }
});

// Reset admin password - ONE TIME USE
router.post('/reset-admin', (req, res) => {
  try {
    const bcrypt = require('bcryptjs');
    const newPass = 'MithaiAdmin@2026';
    const hash = bcrypt.hashSync(newPass, 10);
    run('UPDATE users SET password=? WHERE role=?', [hash, 'admin']);
    const admin = query('SELECT email FROM users WHERE role=?', ['admin'])[0];
    res.json({ success:true, email: admin.email, password: newPass });
  } catch(e) { res.json({ error: e.message }); }
});

// Fix featured namkeen products
router.post('/fix-featured', (req, res) => {
  try {
    const featured = ['Salted Cashew Nuts','Masala Cashew Nuts','Special Mixture','Chegodi','Murukulu','Jantikalu','Chekkalu','Puvvulu Sweet','Peri Peri Cashew Nuts','Cashew 65'];
    featured.forEach(name => run('UPDATE products SET is_featured=1 WHERE name=? AND type=?', [name, 'namkeen']));
    // Also fix sweet featured
    const sweetFeatured = ['Cashew Kathili','Gulab Jamun','Motichur Laddu','Soft Mysore Pak','Sugar Pootharekulu','Badam Halwa','Assorted Cashew Dry Fruit Sweets','Kova Kaja'];
    sweetFeatured.forEach(name => run('UPDATE products SET is_featured=1 WHERE name=? AND type=?', [name, 'sweet']));
    const namkeenCount = query("SELECT COUNT(*) as c FROM products WHERE type='namkeen' AND is_featured=1")[0].c;
    const sweetCount = query("SELECT COUNT(*) as c FROM products WHERE type='sweet' AND is_featured=1")[0].c;
    res.json({ success:true, namkeen: namkeenCount, sweet: sweetCount });
  } catch(e) { res.json({ error: e.message }); }
});

// One-time fix: enable all variants - NO AUTH (remove after use)
router.post('/fix-variants', (req, res) => {
  try {
    run('UPDATE product_variants SET is_available=1');
    const count = query('SELECT COUNT(*) as c FROM product_variants WHERE is_available=1')[0].c;
    res.json({ success:true, message: count + ' variants enabled' });
  } catch(e) { res.json({ error: e.message }); }
});

module.exports = router;
