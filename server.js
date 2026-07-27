require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const cookieParser = require('cookie-parser');
const { getDb } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Security headers
app.use(helmet({ contentSecurityPolicy: false }));

// Rate limiting - 200 requests per 15 minutes per IP
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200, standardHeaders: true, legacyHeaders: false });
app.use('/api/', limiter);

// Stricter limit on auth endpoints - 20 requests per 15 min
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false });
app.use('/api/auth/', authLimiter);

// CORS - restrict to your domain in production
const corsOptions = {
  origin: process.env.NODE_ENV === 'production'
    ? [process.env.APP_URL, 'https://www.' + (process.env.APP_URL||'').replace(/https?:\/\//, '')]
    : '*',
  credentials: true
};
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({ secret: 'mithaikrishna_session_2024', resave: false, saveUninitialized: false }));
app.use(express.static(path.join(__dirname, 'public')));

getDb().then(() => {
  app.use('/api/auth',         require('./routes/auth'));
  app.use('/api/products',     require('./routes/products'));
  app.use('/api/orders',       require('./routes/orders'));
  app.use('/api/users',        require('./routes/users'));
  app.use('/api/upload',       require('./routes/upload'));
  app.use('/api/categories',   require('./routes/categories'));
  app.use('/api/export',       require('./routes/export'));
  app.use('/api/invoice',      require('./routes/invoice'));
  app.use('/api/whatsapp',     require('./routes/whatsapp'));
  app.use('/api/delivery',     require('./routes/delivery'));
  app.use('/api/search',       require('./routes/search'));
  app.use('/api/reset',        require('./routes/reset'));
  app.use('/api/variants',     require('./routes/variants'));
  app.use('/api/customers',    require('./routes/customers'));
  app.use('/api/admin',        require('./routes/admin-panel'));
  app.use('/api/wa-auth',      require('./routes/whatsapp-auth'));
  app.use('/api/addresses',    require('./routes/addresses'));
  app.use('/api/bulk',         require('./routes/bulk'));
  app.use('/api/backups',      require('./routes/backups'));

  const pages = {
    '/': 'index', '/shop': 'shop', '/search': 'search',
    '/cart': 'cart', '/orders': 'orders', '/contact': 'contact',
    '/terms': 'terms', '/forgot-password': 'forgot-password',
    '/reset-password': 'reset-password', '/profile': 'profile',
    '/account': 'account', '/register': 'register', '/checkout': 'checkout',
    '/track': 'track',
    '/admin/login': 'admin-login', '/admin/bulk': 'admin-bulk'
  };
  Object.entries(pages).forEach(([route, file]) => {
    app.get(route, (req, res) => res.sendFile(path.join(__dirname, 'public', file + '.html')));
  });

  // Admin panel — server-side cookie guard
  const jwt = require('jsonwebtoken');
  const { SECRET } = require('./middleware/auth');
  app.get('/admin', (req, res) => {
    const token = req.cookies?.mk_admin_token;
    if (!token) return res.redirect('/admin/login');
    try {
      const decoded = jwt.verify(token, SECRET);
      if (!['admin','manager','staff'].includes(decoded.role)) return res.redirect('/admin/login');
      res.sendFile(path.join(__dirname, 'public', 'admin.html'));
    } catch(e) {
      res.redirect('/admin/login');
    }
  });

  app.listen(PORT, () => {
    console.log(`\n🪔  MithaiKrishna running on http://localhost:${PORT}`);
    console.log(`📧  Email: ${process.env.GMAIL_USER ? '✅ ' + process.env.GMAIL_USER : '⚠️  Not configured'}`);
    console.log(`📱  PWA:   ✅ Enabled`);
    console.log(`🔐  WhatsApp OTP Login: ✅ Ready`);

    // ── AUTO-FIX ON EVERY STARTUP ──
    const { saveDb, query, run } = require('./database');
    const bcrypt = require('bcryptjs');
    try {
      // Add messages column if missing
      try { run('ALTER TABLE support_tickets ADD COLUMN messages TEXT DEFAULT "[]"'); } catch(e) {}
      // Enable all variants
      run('UPDATE product_variants SET is_available=1');
      // Fix featured namkeen
      ['Salted Cashew Nuts','Masala Cashew Nuts','Special Mixture','Chegodi','Murukulu','Jantikalu','Chekkalu','Puvvulu Sweet','Peri Peri Cashew Nuts','Cashew 65']
        .forEach(n => run('UPDATE products SET is_featured=1 WHERE name=? AND type=?', [n,'namkeen']));
      // Fix featured sweets
      ['Cashew Kathili','Gulab Jamun','Motichur Laddu','Soft Mysore Pak','Sugar Pootharekulu','Badam Halwa','Assorted Cashew Dry Fruit Sweets','Kova Kaja']
        .forEach(n => run('UPDATE products SET is_featured=1 WHERE name=? AND type=?', [n,'sweet']));
      // Ensure admin password
      const admin = query("SELECT password FROM users WHERE role='admin'")[0];
      if (admin && !bcrypt.compareSync('MithaiAdmin@2026', admin.password)) {
        run('UPDATE users SET password=? WHERE role=?', [bcrypt.hashSync('MithaiAdmin@2026',10),'admin']);
      }
      saveDb();
      console.log('✅ Auto-fix complete');
    } catch(e) { console.error('Auto-fix error:', e.message); }

    // Periodic DB save every 2 minutes
    setInterval(() => { try { saveDb(); } catch(e) {} }, 2*60*1000);

    // ── AUTOMATIC DATABASE BACKUP (local + optional Google Drive) ──
    // Runs on its own — no manual trigger or external cron needed.
    // Last-run date is persisted in the database (not just memory) so a server
    // restart near 10 PM can't cause a duplicate backup that same night.
    const { runBackup, DRIVE_ENABLED } = require('./backup');
    const { query: bkQuery, run: bkRun } = require('./database');
    console.log(`💾  Auto-backup: ✅ Scheduled daily at 10:00 PM, 7-day retention${DRIVE_ENABLED ? ' (local + Google Drive)' : ' (local only — see backup.js for Drive setup)'}`);

    function getLastBackupDate() {
      const rows = bkQuery(`SELECT value FROM site_settings WHERE key='backup_last_run_date'`);
      return rows[0]?.value || null;
    }
    function setLastBackupDate(dateKey) {
      const exists = bkQuery(`SELECT key FROM site_settings WHERE key='backup_last_run_date'`);
      if (exists.length) bkRun(`UPDATE site_settings SET value=? WHERE key='backup_last_run_date'`, [dateKey]);
      else bkRun(`INSERT INTO site_settings (key, value) VALUES ('backup_last_run_date', ?)`, [dateKey]);
    }
    function checkAndRunBackup() {
      try {
        const now = new Date();
        const todayKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`; // local date, not UTC
        if (getLastBackupDate() === todayKey) return; // already ran tonight

        // Any minute within the 10 PM hour counts — avoids missing the run if the
        // exact top-of-hour moment happens to be skipped by the 60s poll.
        if (now.getHours() === 22) {
          setLastBackupDate(todayKey);
          runBackup();
        }
      } catch(e) { console.error('❌ Backup schedule check failed:', e.message); }
    }
    setInterval(checkAndRunBackup, 60 * 1000);

    // ── AUTOMATIC DAILY/WEEKLY SALES SUMMARY EMAIL ──
    // Time and on/off toggles are configurable from Admin → Backups → Sales Summary Reports.
    // Last-sent date is persisted in the database (not just memory) so a server restart
    // can't cause a day to be silently skipped — it catches up automatically on startup.
    const { sendDailySummary, sendWeeklySummary } = require('./salesSummary');
    const { query: dbQuery, run: dbRun } = require('./database');
    console.log('📊  Sales summary email: ✅ Time & on/off controlled from Admin → Backups (default 8:00 AM daily, Monday weekly)');

    function getLastSummaryDate() {
      const rows = dbQuery(`SELECT value FROM site_settings WHERE key='summary_last_sent_date'`);
      return rows[0]?.value || null;
    }
    function setLastSummaryDate(dateKey) {
      const exists = dbQuery(`SELECT key FROM site_settings WHERE key='summary_last_sent_date'`);
      if (exists.length) dbRun(`UPDATE site_settings SET value=? WHERE key='summary_last_sent_date'`, [dateKey]);
      else dbRun(`INSERT INTO site_settings (key, value) VALUES ('summary_last_sent_date', ?)`, [dateKey]);
    }
    function checkAndSendSummary() {
      try {
        const rows = dbQuery(`SELECT value FROM site_settings WHERE key='summary_time'`);
        const configuredTime = (rows[0]?.value) || '08:00';
        const [h, m] = configuredTime.split(':').map(Number);
        const now = new Date();
        const todayKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`; // local date, not UTC — avoids a mismatch for early-morning IST times
        const alreadySentToday = getLastSummaryDate() === todayKey;
        if (alreadySentToday) return;

        // Fires either at the exact configured minute, OR — on startup — catches up if
        // that time has already passed today and nothing was sent yet (covers server downtime).
        const targetHasPassed = now.getHours() > h || (now.getHours() === h && now.getMinutes() >= m);
        if (targetHasPassed) {
          setLastSummaryDate(todayKey);
          sendDailySummary();
          if (now.getDay() === 1) sendWeeklySummary(); // Mondays also get the weekly recap
        }
      } catch (e) { console.error('❌ Summary schedule check failed:', e.message); }
    }
    checkAndSendSummary(); // catch-up check immediately on startup
    setInterval(checkAndSendSummary, 60 * 1000);
  });
});
