const express = require('express');
const router = express.Router();
const { query, run } = require('../database');
const { adminMiddleware } = require('../middleware/auth');
const XLSX = require('xlsx');

// Auto create table
try {
  run(`CREATE TABLE IF NOT EXISTS customer_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, email TEXT, phone TEXT, address TEXT,
    source TEXT DEFAULT 'order', tags TEXT DEFAULT '',
    notes TEXT DEFAULT '', created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
} catch(e) {}

// Sync customers from users + orders automatically
function syncCustomers() {
  try {
    const users = query(`SELECT name, email, phone, address FROM users WHERE role='customer'`);
    users.forEach(u => {
      if (!u.email) return;
      const ex = query('SELECT id FROM customer_data WHERE email=?', [u.email]);
      if (!ex.length) run('INSERT INTO customer_data (name,email,phone,address,source) VALUES (?,?,?,?,?)',
        [u.name||'', u.email, u.phone||'', u.address||'', 'registration']);
      else run("UPDATE customer_data SET name=COALESCE(NULLIF(?,''),name), phone=COALESCE(NULLIF(?,''),phone) WHERE email=?",
        [u.name||'', u.phone||'', u.email]);
    });
    const orders = query(`SELECT DISTINCT u.name, u.email, o.phone, o.delivery_address 
      FROM orders o JOIN users u ON o.user_id=u.id WHERE u.email IS NOT NULL`);
    orders.forEach(o => {
      if (!o.email) return;
      const ex = query('SELECT id FROM customer_data WHERE email=?', [o.email]);
      if (!ex.length) run('INSERT OR IGNORE INTO customer_data (name,email,phone,address,source) VALUES (?,?,?,?,?)',
        [o.name||'', o.email, o.phone||'', o.delivery_address||'', 'order']);
      else if (o.phone || o.delivery_address) {
        run("UPDATE customer_data SET phone=CASE WHEN phone='' OR phone IS NULL THEN ? ELSE phone END, address=CASE WHEN address='' OR address IS NULL THEN ? ELSE address END WHERE email=?",
          [o.phone||'', o.delivery_address||'', o.email]);
      }
    });
  } catch(e) { console.log('Sync error:', e.message); }
}

// ── FIXED: specific routes BEFORE /:id to avoid Express matching them as IDs ──

// Stats - MUST be before /:id
router.get('/stats', adminMiddleware, (req, res) => {
  syncCustomers();
  try {
    const total = query('SELECT COUNT(*) as c FROM customer_data')[0].c;
    const withEmail = query("SELECT COUNT(*) as c FROM customer_data WHERE email != '' AND email IS NOT NULL")[0].c;
    const withPhone = query("SELECT COUNT(*) as c FROM customer_data WHERE phone != '' AND phone IS NOT NULL")[0].c;
    const recent = query('SELECT COUNT(*) as c FROM customer_data WHERE created_at >= DATE("now","-30 days")')[0].c;
    res.json({ total, withEmail, withPhone, recent });
  } catch(e) { res.json({ total: 0, withEmail: 0, withPhone: 0, recent: 0 }); }
});

// Export - MUST be before /:id
router.get('/export', adminMiddleware, (req, res) => {
  try {
    syncCustomers();
    const customers = query(`
      SELECT 
        cd.name as 'Name', cd.email as 'Email', cd.phone as 'Phone',
        cd.address as 'Address', cd.source as 'Source', cd.tags as 'Tags',
        cd.notes as 'Notes',
        COUNT(DISTINCT o.id) as 'Total Orders',
        COALESCE(SUM(o.total_amount),0) as 'Total Spent (₹)',
        MAX(o.created_at) as 'Last Order',
        cd.created_at as 'Registered On'
      FROM customer_data cd
      LEFT JOIN users u ON cd.email = u.email
      LEFT JOIN orders o ON u.id = o.user_id
      GROUP BY cd.id
      ORDER BY cd.created_at DESC`);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(customers);
    ws['!cols'] = [20,28,15,35,12,15,20,12,15,20,20].map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, 'Customers');
    const total = customers.length;
    const withEmail = customers.filter(c => c['Email']).length;
    const withPhone = customers.filter(c => c['Phone']).length;
    const summary = [{ 'Total Customers': total, 'With Email': withEmail, 'With Phone': withPhone, 'Export Date': new Date().toLocaleDateString('en-IN') }];
    const ws2 = XLSX.utils.json_to_sheet(summary);
    XLSX.utils.book_append_sheet(wb, ws2, 'Summary');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = `MithaiKrishna_Customers_${new Date().toISOString().split('T')[0]}.xlsx`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch(e) { res.json({ error: e.message }); }
});

// Get all customers
router.get('/',  (req, res) => {
  syncCustomers();
  try {
    const customers = query(`
      SELECT cd.*, 
        COUNT(DISTINCT o.id) as order_count,
        SUM(o.total_amount) as total_spent,
        MAX(o.created_at) as last_order
      FROM customer_data cd
      LEFT JOIN users u ON cd.email = u.email
      LEFT JOIN orders o ON u.id = o.user_id
      GROUP BY cd.id
      ORDER BY cd.created_at DESC`);
    res.json(customers);
  } catch(e) {
    res.json(query('SELECT * FROM customer_data ORDER BY created_at DESC'));
  }
});

// Add/update customer manually
router.post('/', adminMiddleware, (req, res) => {
  try {
    const { name, email, phone, address, tags, notes } = req.body;
    if (!email && !phone) return res.json({ error: 'Email or phone required' });
    const existing = email ? query('SELECT id FROM customer_data WHERE email=?', [email]) : [];
    if (existing.length) {
      run('UPDATE customer_data SET name=?,phone=?,address=?,tags=?,notes=? WHERE email=?',
        [name||'', phone||'', address||'', tags||'', notes||'', email]);
    } else {
      run('INSERT INTO customer_data (name,email,phone,address,tags,notes,source) VALUES (?,?,?,?,?,?,?)',
        [name||'', email||'', phone||'', address||'', tags||'', notes||'', 'manual']);
    }
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

router.put('/:id', adminMiddleware, (req, res) => {
  try {
    const { name, email, phone, address, tags, notes } = req.body;
    run('UPDATE customer_data SET name=?,email=?,phone=?,address=?,tags=?,notes=? WHERE id=?',
      [name||'', email||'', phone||'', address||'', tags||'', notes||'', req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

router.delete('/:id', adminMiddleware, (req, res) => {
  run('DELETE FROM customer_data WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;
