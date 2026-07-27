// ── AUTOMATIC DAILY SALES SUMMARY ───────────────────────────────────────────
// Sent to your own inbox every morning so you don't have to log into the
// admin panel to check yesterday's numbers. Scheduled from server.js —
// no manual trigger needed.

const { query } = require('./database');

function getYesterdayRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  return { start: start.toISOString(), end: end.toISOString(), label: start.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) };
}

function getLastWeekRange() {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const start = new Date(end); start.setDate(start.getDate() - 7);
  return { start: start.toISOString(), end: end.toISOString(), label: `${start.toLocaleDateString('en-IN',{day:'numeric',month:'short'})} – ${new Date(end.getTime()-1).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}` };
}

function buildStats(start, end) {
  const orders = query(`SELECT * FROM orders WHERE created_at >= ? AND created_at < ?`, [start, end]);
  const orderCount = orders.length;
  const revenue = orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + (o.total_amount || 0), 0);
  const delivered = orders.filter(o => o.status === 'delivered').length;
  const pending = orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length;
  const cancelled = orders.filter(o => o.status === 'cancelled').length;

  const orderIds = orders.map(o => o.id);
  let topProducts = [];
  if (orderIds.length) {
    const placeholders = orderIds.map(() => '?').join(',');
    topProducts = query(`
      SELECT p.name as name, SUM(oi.quantity) as qty
      FROM order_items oi JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id IN (${placeholders})
      GROUP BY p.id ORDER BY qty DESC LIMIT 5`, orderIds);
  }

  return { orderCount, revenue, delivered, pending, cancelled, topProducts };
}

async function sendDailySummary() {
  try {
    const settingRows = query(`SELECT key, value FROM site_settings WHERE key IN ('summary_daily_enabled','summary_recipient')`);
    const s = {}; settingRows.forEach(r => s[r.key] = r.value);
    if (s.summary_daily_enabled === '0') { console.log('📊 Daily summary skipped (disabled in settings)'); return; }

    const { start, end, label } = getYesterdayRange();
    const stats = buildStats(start, end);
    const mailer = require('./mailer');
    await mailer.sendSalesSummary({ periodLabel: label, ...stats, recipient: s.summary_recipient });
  } catch (e) {
    console.error('❌ Daily summary failed:', e.message);
  }
}

async function sendWeeklySummary() {
  try {
    const settingRows = query(`SELECT key, value FROM site_settings WHERE key IN ('summary_weekly_enabled','summary_recipient')`);
    const s = {}; settingRows.forEach(r => s[r.key] = r.value);
    if (s.summary_weekly_enabled === '0') { console.log('📊 Weekly summary skipped (disabled in settings)'); return; }

    const { start, end, label } = getLastWeekRange();
    const stats = buildStats(start, end);
    const mailer = require('./mailer');
    await mailer.sendSalesSummary({ periodLabel: `Week of ${label}`, ...stats, recipient: s.summary_recipient });
  } catch (e) {
    console.error('❌ Weekly summary failed:', e.message);
  }
}

module.exports = { sendDailySummary, sendWeeklySummary };
