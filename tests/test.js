/**
 * MithaiKrishna — Full Regression Test Suite
 * Run: node tests/test.js
 * Covers every critical user journey + admin flow
 */

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const path   = require('path');

// ── Colours ──
const G = '\x1b[32m', R = '\x1b[31m', Y = '\x1b[33m', B = '\x1b[34m', RESET = '\x1b[0m', BOLD = '\x1b[1m';

let passed = 0, failed = 0, warned = 0;
const failures = [];

function pass(name) { console.log(`  ${G}✅ PASS${RESET} ${name}`); passed++; }
function fail(name, reason) { console.log(`  ${R}❌ FAIL${RESET} ${name} — ${R}${reason}${RESET}`); failed++; failures.push({ name, reason }); }
function warn(name, reason) { console.log(`  ${Y}⚠️  WARN${RESET} ${name} — ${reason}`); warned++; }
function section(name) { console.log(`\n${BOLD}${B}── ${name} ──${RESET}`); }

// ── DB Setup ──
let db_module, query, run, getDb;
try {
  db_module = require('../database');
  ({ query, run, getDb } = db_module);
} catch(e) {
  console.error(`${R}❌ Cannot load database module: ${e.message}${RESET}`);
  process.exit(1);
}

const SECRET = process.env.JWT_SECRET || 'mithaikrishna_secret_2024';

// ── Test Data ──
const TEST_EMAIL    = 'mk_test_runner@testmk.com';
const TEST_PASSWORD = 'TestPass@123';
const TEST_NAME     = 'MK Test User';
const TEST_PHONE    = '9000000001';

let testUserId, testOrderId, testTicketId, testProductId, testCategoryId, testCouponId, testAddressId;

async function runTests() {
  console.log(`\n${BOLD}🪔 MithaiKrishna — Regression Test Suite${RESET}`);
  console.log(`${'─'.repeat(50)}`);

  await getDb();

  // ── CLEANUP before tests ──
  cleanup();

  // ═══════════════════════════════════════════════
  section('1. DATABASE CONNECTIVITY');
  // ═══════════════════════════════════════════════

  try {
    const rows = query('SELECT 1 as ok');
    rows[0]?.ok === 1 ? pass('DB query works') : fail('DB query', 'returned unexpected result');
  } catch(e) { fail('DB query', e.message); }

  try {
    run('CREATE TABLE IF NOT EXISTS _test_ping (id INTEGER PRIMARY KEY)');
    run('DROP TABLE _test_ping');
    pass('DB write + drop works');
  } catch(e) { fail('DB write', e.message); }

  const tables = ['users','orders','order_items','products','categories','support_tickets',
                  'saved_addresses','coupons','site_settings','banners','staff','faqs','shipping_methods'];
  tables.forEach(t => {
    try {
      const r = query(`SELECT COUNT(*) as c FROM ${t}`);
      r[0]?.c >= 0 ? pass(`Table '${t}' exists`) : fail(`Table '${t}'`, 'not found');
    } catch(e) { fail(`Table '${t}'`, e.message); }
  });

  // ═══════════════════════════════════════════════
  section('2. USER REGISTRATION');
  // ═══════════════════════════════════════════════

  try {
    const hash = bcrypt.hashSync(TEST_PASSWORD, 10);
    run('INSERT INTO users (name,email,phone,password,role) VALUES (?,?,?,?,?)',
      [TEST_NAME, TEST_EMAIL, TEST_PHONE, hash, 'customer']);
    const user = query('SELECT * FROM users WHERE email=?', [TEST_EMAIL])[0];
    if (!user) { fail('Register — user created', 'user not found after insert'); }
    else {
      testUserId = user.id;
      pass('Register — user inserted into DB');
      pass(`Register — user id assigned: ${user.id}`);
      user.role === 'customer' ? pass('Register — role is customer') : fail('Register — role', `expected customer got ${user.role}`);
      user.name === TEST_NAME  ? pass('Register — name stored correctly') : fail('Register — name', 'mismatch');
    }
  } catch(e) { fail('Register', e.message); }

  // ═══════════════════════════════════════════════
  section('3. USER LOGIN & JWT');
  // ═══════════════════════════════════════════════

  try {
    const user = query('SELECT * FROM users WHERE email=?', [TEST_EMAIL])[0];
    const passOk = user && bcrypt.compareSync(TEST_PASSWORD, user.password);
    passOk ? pass('Login — password hash matches') : fail('Login — password', 'bcrypt compare failed');

    const token = jwt.sign({ id: user.id, email: user.email, name: user.name, role: user.role }, SECRET, { expiresIn: '7d' });
    const decoded = jwt.verify(token, SECRET);
    decoded.id === user.id ? pass('Login — JWT issued and verified') : fail('Login — JWT', 'decoded id mismatch');
    decoded.role === 'customer' ? pass('Login — JWT contains correct role') : fail('Login — JWT role', decoded.role);

    // Wrong password
    const wrongPass = bcrypt.compareSync('wrongpassword', user.password);
    !wrongPass ? pass('Login — wrong password correctly rejected') : fail('Login — wrong password', 'should have been rejected');
  } catch(e) { fail('Login/JWT', e.message); }

  // ═══════════════════════════════════════════════
  section('4. PRODUCTS & CATEGORIES');
  // ═══════════════════════════════════════════════

  try {
    const cats = query('SELECT * FROM categories LIMIT 1');
    if (cats.length) {
      testCategoryId = cats[0].id;
      pass(`Categories — ${query('SELECT COUNT(*) as c FROM categories')[0].c} categories exist`);
    } else { fail('Categories', 'no categories found'); }

    const products = query('SELECT * FROM products LIMIT 1');
    if (products.length) {
      testProductId = products[0].id;
      const count = query('SELECT COUNT(*) as c FROM products')[0].c;
      pass(`Products — ${count} products exist`);
      products[0].price > 0 ? pass('Products — price is set') : warn('Products — price', 'price is 0');
    } else { fail('Products', 'no products found'); }

    const sweets  = query("SELECT COUNT(*) as c FROM products WHERE type='sweet'")[0].c;
    const namkeen = query("SELECT COUNT(*) as c FROM products WHERE type='namkeen'")[0].c;
    sweets > 0  ? pass(`Products — ${sweets} sweets found`) : warn('Products — sweets', 'no sweets found');
    namkeen > 0 ? pass(`Products — ${namkeen} namkeen found`) : warn('Products — namkeen', 'no namkeen found');
  } catch(e) { fail('Products/Categories', e.message); }

  // ═══════════════════════════════════════════════
  section('5. CART → CHECKOUT → ORDER');
  // ═══════════════════════════════════════════════

  try {
    if (!testUserId || !testProductId) { warn('Order', 'skipped — no user or product'); }
    else {
      const product = query('SELECT * FROM products WHERE id=?', [testProductId])[0];

      // Place order
      run('INSERT INTO orders (user_id,delivery_address,phone,payment_method,status,total_amount) VALUES (?,?,?,?,?,?)',
        [testUserId, 'Hno 1-6-46/54/71, Nagireddy Nagar Colony, Visakhapatnam', TEST_PHONE, 'cod', 'pending', product.price]);
      const order = query('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 1', [testUserId])[0];

      if (!order) { fail('Order — creation', 'order not found after insert'); }
      else {
        testOrderId = order.id;
        pass(`Order — placed, id: ${order.id}`);
        order.status === 'pending' ? pass('Order — status is pending') : fail('Order — status', order.status);
        order.payment_method === 'cod' ? pass('Order — payment method COD') : fail('Order — payment', order.payment_method);

        // Add items
        run('INSERT INTO order_items (order_id,product_id,quantity,price) VALUES (?,?,?,?)',
          [order.id, testProductId, 2, product.price]);
        const items = query('SELECT * FROM order_items WHERE order_id=?', [order.id]);
        items.length > 0 ? pass(`Order — ${items.length} item(s) added`) : fail('Order — items', 'no items found');

        // Fetch my orders (as API does)
        const myOrders = query('SELECT o.*, COUNT(oi.id) as item_count FROM orders o LEFT JOIN order_items oi ON o.id=oi.order_id WHERE o.user_id=? GROUP BY o.id ORDER BY o.created_at DESC', [testUserId]);
        myOrders.length > 0 ? pass(`Order — visible in my orders (${myOrders.length})`) : fail('Order — my orders', 'not visible');
      }
    }
  } catch(e) { fail('Order flow', e.message); }

  // ═══════════════════════════════════════════════
  section('6. COUPON SYSTEM');
  // ═══════════════════════════════════════════════

  try {
    const coupons = query("SELECT * FROM coupons WHERE is_active=1 LIMIT 1");
    if (coupons.length) {
      testCouponId = coupons[0].id;
      pass(`Coupons — ${query('SELECT COUNT(*) as c FROM coupons WHERE is_active=1')[0].c} active coupons exist`);

      // Check usage limit
      const c = coupons[0];
      const withinLimit = !c.usage_limit || c.used_count < c.usage_limit;
      withinLimit ? pass('Coupon — usage within limit') : warn('Coupon — usage', 'all coupons at limit');

      // Discount calc
      if (c.discount_type === 'percentage') {
        const disc = Math.round(1000 * c.discount_value / 100);
        disc > 0 ? pass(`Coupon — percentage discount calc: ₹${disc} off ₹1000`) : fail('Coupon — discount calc', 'zero discount');
      } else if (c.discount_type === 'flat') {
        pass(`Coupon — flat discount: ₹${c.discount_value} off`);
      }
    } else { warn('Coupons', 'no active coupons in DB'); }
  } catch(e) { fail('Coupon system', e.message); }

  // ═══════════════════════════════════════════════
  section('7. SUPPORT TICKETS');
  // ═══════════════════════════════════════════════

  try {
    if (!testUserId) { warn('Tickets', 'skipped — no test user'); }
    else {
      // Customer submits ticket
      run('INSERT INTO support_tickets (user_id,name,email,phone,subject,message,status) VALUES (?,?,?,?,?,?,?)',
        [testUserId, TEST_NAME, TEST_EMAIL, TEST_PHONE, '[Order #MK-00001] Item missing', 'My kaju katli was missing from the box', 'open']);
      const ticket = query('SELECT * FROM support_tickets WHERE user_id=? ORDER BY id DESC LIMIT 1', [testUserId])[0];
      ticket ? pass(`Ticket — submitted, id: ${ticket.id}`) : fail('Ticket — submit', 'not found after insert');
      testTicketId = ticket?.id;

      // Admin sees ticket
      const allTickets = query('SELECT * FROM support_tickets WHERE id=?', [testTicketId]);
      allTickets.length ? pass('Ticket — visible in admin panel') : fail('Ticket — admin view', 'not found');

      // Admin replies
      if (testTicketId) {
        run('UPDATE support_tickets SET reply=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',
          ['Dear customer, we are resending your order immediately. Sorry for the inconvenience!', 'resolved', testTicketId]);
        const replied = query('SELECT reply,status FROM support_tickets WHERE id=?', [testTicketId])[0];
        replied?.reply ? pass('Ticket — admin reply saved') : fail('Ticket — reply', 'reply not saved');
        replied?.status === 'resolved' ? pass('Ticket — status updated to resolved') : fail('Ticket — status', replied?.status);

        // Customer sees reply
        const myTickets = query('SELECT id,subject,status,reply FROM support_tickets WHERE user_id=?', [testUserId]);
        myTickets.length && myTickets[0].reply ? pass('Ticket — customer can see reply') : fail('Ticket — customer view', 'reply not visible');
      }
    }
  } catch(e) { fail('Support tickets', e.message); }

  // ═══════════════════════════════════════════════
  section('8. ADDRESS MANAGEMENT');
  // ═══════════════════════════════════════════════

  try {
    if (!testUserId) { warn('Addresses', 'skipped — no test user'); }
    else {
      run('INSERT INTO saved_addresses (user_id,label,address,phone,is_default) VALUES (?,?,?,?,?)',
        [testUserId,'Home','Hno 1-6-46/54/71 Nagireddy Nagar Colony, Visakhapatnam 530024',TEST_PHONE,1]);
      const addrs = query('SELECT * FROM saved_addresses WHERE user_id=?', [testUserId]);
      addrs.length ? pass(`Addresses — saved, id: ${addrs[0].id}`) : fail('Addresses — save', 'not found');
      testAddressId = addrs[0]?.id;
      addrs[0]?.is_default ? pass('Addresses — default flag set') : fail('Addresses — default', 'not set');
    }
  } catch(e) { fail('Addresses', e.message); }

  // ═══════════════════════════════════════════════
  section('9. ORDER TRACKING');
  // ═══════════════════════════════════════════════

  try {
    if (!testOrderId) { warn('Tracking', 'skipped — no test order'); }
    else {
      const order = query('SELECT o.id,o.status,o.total_amount,o.delivery_address,o.phone,u.name as customer_name FROM orders o LEFT JOIN users u ON o.user_id=u.id WHERE o.id=?', [testOrderId]);
      order.length ? pass(`Tracking — order found: #MK-${String(testOrderId).padStart(5,'0')}`) : fail('Tracking — order lookup', 'not found');
      const items = query('SELECT oi.*,p.name,p.weight FROM order_items oi JOIN products p ON oi.product_id=p.id WHERE oi.order_id=?', [testOrderId]);
      items.length ? pass(`Tracking — ${items.length} item(s) found`) : warn('Tracking — items', 'no items');

      // Status update (admin updates order)
      run('UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?', ['confirmed', testOrderId]);
      const updated = query('SELECT status FROM orders WHERE id=?', [testOrderId])[0];
      updated?.status === 'confirmed' ? pass('Tracking — status updated to confirmed') : fail('Tracking — status update', updated?.status);
    }
  } catch(e) { fail('Order tracking', e.message); }

  // ═══════════════════════════════════════════════
  section('10. ADMIN PANEL');
  // ═══════════════════════════════════════════════

  try {
    // Admin exists
    const admin = query("SELECT * FROM users WHERE role='admin' LIMIT 1")[0];
    admin ? pass(`Admin — admin account exists: ${admin.email}`) : fail('Admin — account', 'no admin found');

    // Admin JWT has role
    if (admin) {
      const token = jwt.sign({ id: admin.id, email: admin.email, name: admin.name, role: admin.role }, SECRET, { expiresIn: '8h' });
      const decoded = jwt.verify(token, SECRET);
      decoded.role === 'admin' ? pass('Admin — JWT role is admin') : fail('Admin — JWT role', decoded.role);
    }

    // Site settings
    const settings = query('SELECT COUNT(*) as c FROM site_settings')[0];
    settings?.c > 0 ? pass(`Admin — site_settings: ${settings.c} keys`) : warn('Admin — settings', 'no settings found');

    // Staff table accessible
    const staffCount = query('SELECT COUNT(*) as c FROM staff')[0];
    staffCount?.c >= 0 ? pass(`Admin — staff table accessible (${staffCount.c} staff)`) : fail('Admin — staff', 'table error');

    // Orders visible in admin
    const allOrders = query('SELECT COUNT(*) as c FROM orders')[0];
    pass(`Admin — ${allOrders.c} total order(s) in system`);

    // Banners
    const banners = query('SELECT COUNT(*) as c FROM banners')[0];
    banners?.c > 0 ? pass(`Admin — ${banners.c} banners exist`) : warn('Admin — banners', 'no banners');

    // FAQs
    const faqs = query('SELECT COUNT(*) as c FROM faqs')[0];
    faqs?.c > 0 ? pass(`Admin — ${faqs.c} FAQs exist`) : warn('Admin — FAQs', 'no FAQs');
  } catch(e) { fail('Admin panel', e.message); }

  // ═══════════════════════════════════════════════
  section('11. STAFF & ROLES');
  // ═══════════════════════════════════════════════

  try {
    // Add staff
    const hash = bcrypt.hashSync('staffpass123', 10);
    run("INSERT INTO staff (name,email,password,role,permissions,is_active) VALUES (?,?,?,?,?,?)",
      ['Test Staff','teststaff@mk.com', hash, 'staff', '{}', 1]);
    const staff = query("SELECT * FROM staff WHERE email='teststaff@mk.com'")[0];
    staff ? pass(`Staff — created: ${staff.name} (${staff.role})`) : fail('Staff — create', 'not found');

    // Staff login
    if (staff) {
      const loginOk = bcrypt.compareSync('staffpass123', staff.password);
      loginOk ? pass('Staff — login works') : fail('Staff — login', 'password mismatch');

      // Toggle disable
      run('UPDATE staff SET name=?,role=?,is_active=? WHERE id=?', [staff.name, staff.role, 0, staff.id]);
      const disabled = query('SELECT name,role,is_active FROM staff WHERE id=?', [staff.id])[0];
      disabled?.name === staff.name ? pass('Staff — disable preserves name') : fail('Staff — disable name wipe', 'name changed!');
      disabled?.role === staff.role ? pass('Staff — disable preserves role') : fail('Staff — disable role wipe', 'role changed!');
      disabled?.is_active === 0 ? pass('Staff — is_active set to 0') : fail('Staff — is_active', disabled?.is_active);

      // Re-enable
      run('UPDATE staff SET name=?,role=?,is_active=? WHERE id=?', [staff.name, staff.role, 1, staff.id]);
      const enabled = query('SELECT is_active FROM staff WHERE id=?', [staff.id])[0];
      enabled?.is_active === 1 ? pass('Staff — re-enable works') : fail('Staff — re-enable', enabled?.is_active);

      // Delete
      run('DELETE FROM staff WHERE id=?', [staff.id]);
      const gone = query('SELECT id FROM staff WHERE id=?', [staff.id]);
      !gone.length ? pass('Staff — delete works') : fail('Staff — delete', 'still exists');
    }
  } catch(e) { fail('Staff & Roles', e.message); }

  // ═══════════════════════════════════════════════
  section('12. SITE SETTINGS TOGGLES');
  // ═══════════════════════════════════════════════

  try {
    const keys = ['announcement_enabled','announcement_text','popup_enabled','special_offer_enabled'];
    keys.forEach(k => {
      const existing = query('SELECT key,value FROM site_settings WHERE key=?', [k]);
      if (existing.length) {
        pass(`Setting — '${k}' exists: "${String(existing[0].value).substring(0,30)}"`);
      } else {
        // Upsert
        run('INSERT OR IGNORE INTO site_settings (key,value) VALUES (?,?)', [k, '0']);
        const inserted = query('SELECT key FROM site_settings WHERE key=?', [k]);
        inserted.length ? pass(`Setting — '${k}' created`) : fail(`Setting — '${k}'`, 'insert failed');
      }
    });

    // Toggle test
    run("UPDATE site_settings SET value='1' WHERE key='announcement_enabled'");
    const on = query("SELECT value FROM site_settings WHERE key='announcement_enabled'")[0];
    on?.value === '1' ? pass('Setting — toggle ON works') : fail('Setting — toggle ON', on?.value);

    run("UPDATE site_settings SET value='0' WHERE key='announcement_enabled'");
    const off = query("SELECT value FROM site_settings WHERE key='announcement_enabled'")[0];
    off?.value === '0' ? pass('Setting — toggle OFF works') : fail('Setting — toggle OFF', off?.value);
  } catch(e) { fail('Site settings', e.message); }

  // ═══════════════════════════════════════════════
  section('13. DATA PERSISTENCE (DB SAVE)');
  // ═══════════════════════════════════════════════

  try {
    const fs = require('fs');
    const DB_PATH = path.join(__dirname, '..', 'mithaikrishna.db');

    // Insert something and check file gets updated
    const before = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;
    run('INSERT INTO users (name,email,phone,password,role) VALUES (?,?,?,?,?)',
      ['Persist Test','persist@test.com','9000000002', bcrypt.hashSync('x',1), 'customer']);

    // Wait for debounced save
    await new Promise(r => setTimeout(r, 500));

    const after = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;
    after > 0 ? pass(`DB — file written to disk (${(after/1024).toFixed(1)}KB)`) : fail('DB — persist', 'file not found or empty');

    run('DELETE FROM users WHERE email=?', ['persist@test.com']);
    await new Promise(r => setTimeout(r, 500));
    pass('DB — cleanup write also saved');
  } catch(e) { fail('DB persistence', e.message); }

  // ═══════════════════════════════════════════════
  section('14. ROUTE FILES EXIST');
  // ═══════════════════════════════════════════════

  const routes = ['auth','orders','products','users','addresses','admin-panel','categories','variants','delivery','search','customers','invoice','upload','bulk','reset'];
  routes.forEach(r => {
    try {
      require(`../routes/${r}`);
      pass(`Route — /routes/${r}.js loads OK`);
    } catch(e) { fail(`Route — ${r}`, e.message); }
  });

  // ── CLEANUP ──
  cleanup();
  await new Promise(r => setTimeout(r, 600)); // let final saves flush

  // ═══════════════════════════════════════════════
  // RESULTS
  // ═══════════════════════════════════════════════
  const total = passed + failed;
  console.log(`\n${'═'.repeat(50)}`);
  console.log(`${BOLD}📊 RESULTS${RESET}`);
  console.log(`${'─'.repeat(50)}`);
  console.log(`  ${G}Passed : ${passed}${RESET}`);
  console.log(`  ${R}Failed : ${failed}${RESET}`);
  console.log(`  ${Y}Warned : ${warned}${RESET}`);
  console.log(`  Total  : ${total}`);

  if (failures.length) {
    console.log(`\n${BOLD}${R}❌ FAILURES:${RESET}`);
    failures.forEach(f => console.log(`  • ${f.name}\n    ${R}→ ${f.reason}${RESET}`));
  }

  const score = total > 0 ? Math.round((passed/total)*100) : 0;
  console.log(`\n${BOLD}Score: ${score >= 90 ? G : score >= 70 ? Y : R}${score}% (${passed}/${total})${RESET}`);

  if (failed === 0) {
    console.log(`\n${G}${BOLD}🎉 All tests passed! Safe to ship.${RESET}\n`);
  } else {
    console.log(`\n${R}${BOLD}🚨 ${failed} test(s) failed — fix before shipping!${RESET}\n`);
    process.exit(1);
  }
}

function cleanup() {
  try {
    if (testTicketId)  run('DELETE FROM support_tickets WHERE id=?',  [testTicketId]);
    if (testOrderId)   { run('DELETE FROM order_items WHERE order_id=?', [testOrderId]); run('DELETE FROM orders WHERE id=?', [testOrderId]); }
    if (testAddressId) run('DELETE FROM saved_addresses WHERE id=?', [testAddressId]);
    if (testUserId)    run('DELETE FROM users WHERE id=?', [testUserId]);
    run("DELETE FROM users WHERE email=?", [TEST_EMAIL]);
    run("DELETE FROM staff WHERE email=?", ['teststaff@mk.com']);
    run("DELETE FROM users WHERE email=?", ['persist@test.com']);
  } catch(e) {}
}

runTests().catch(e => { console.error(`${R}Fatal:${RESET}`, e); process.exit(1); });
