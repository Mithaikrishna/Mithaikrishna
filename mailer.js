const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');

const GMAIL_USER = process.env.GMAIL_USER || 'mithaikrishna.sales@gmail.com';
const APP_URL = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
const GMAIL_PASS = (process.env.GMAIL_PASS || '').replace(/\s/g, '');
if (!GMAIL_PASS) console.warn('⚠️  GMAIL_PASS is not set in .env — emails will fail to send until this is configured.');

// ── LOGO (embedded via CID so it renders regardless of domain/localhost) ─────
const LOGO_PATH = path.join(__dirname, 'public', 'images', 'logo.png');
const LOGO_CID = 'mklogo';
const LOGO_ATTACHMENT = fs.existsSync(LOGO_PATH)
  ? [{ filename: 'logo.png', path: LOGO_PATH, cid: LOGO_CID }]
  : [];

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!GMAIL_USER || !GMAIL_PASS) { console.log('⚠️  Email not configured'); return null; }
  transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 587, secure: false,
    auth: { user: GMAIL_USER, pass: GMAIL_PASS },
    tls: { rejectUnauthorized: false }
  });
  return transporter;
}

// ── MASTER TEMPLATE ──────────────────────────────────────────────────────────
function masterTemplate({ title, preheader, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>${title}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&display=swap');
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'DM Sans',Arial,sans-serif;background:#f5f0eb;padding:20px 0}
    .email-wrap{max-width:600px;margin:0 auto}
    .card{background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 20px rgba(139,26,26,0.1)}
    .header{background:linear-gradient(135deg,#6B1010 0%,#8B1A1A 100%);padding:40px 40px 32px;text-align:center}
    .header-logo-wrap{width:64px;height:64px;border-radius:16px;background:rgba(255,255,255,0.1);display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px}
    .header-logo{width:64px;height:64px;border-radius:16px;object-fit:contain}
    .header-name{font-size:26px;font-weight:700;color:#ffffff;letter-spacing:0.5px}
    .krishna-script{font-family:'Segoe Script','Bradley Hand','Brush Script MT',cursive;font-weight:400;font-style:italic;font-size:1em}
    .header-tagline{font-size:11px;color:#F0997B;letter-spacing:2.5px;text-transform:uppercase;margin-top:8px}
    .header-divider{width:36px;height:3px;background:#D85A30;border-radius:2px;margin:16px auto 0}
    .body{padding:36px 40px}
    .greeting{font-size:22px;font-weight:700;color:#1a1512;margin-bottom:10px}
    .text{font-size:15px;color:#4a4540;line-height:1.8;margin-bottom:14px}
    .highlight-box{background:#fff8f5;border-left:4px solid #8B1A1A;border-radius:0 10px 10px 0;padding:16px 20px;margin:18px 0}
    .highlight-box p{font-size:14px;color:#1a1512;margin-bottom:6px;line-height:1.6}
    .highlight-box p:last-child{margin-bottom:0}
    .highlight-box strong{color:#8B1A1A}
    .order-table{width:100%;border-collapse:collapse;margin:18px 0;border-radius:10px;overflow:hidden}
    .order-table th{background:#8B1A1A;color:#D4A843;padding:10px 14px;text-align:left;font-size:12px;letter-spacing:1px;text-transform:uppercase}
    .order-table td{padding:11px 14px;border-bottom:1px solid #f5ede0;font-size:14px;color:#1a1512}
    .order-table tr:last-child td{border:none}
    .order-table .total-row td{background:#fff8f5;font-weight:700;color:#8B1A1A;font-size:15px}
    .discount-row td{color:#16a34a}
    .status-badge{display:inline-block;padding:6px 18px;border-radius:20px;font-size:13px;font-weight:700;letter-spacing:0.5px}
    .btn{display:inline-block;padding:14px 32px;border-radius:30px;text-decoration:none;font-size:14px;font-weight:700;letter-spacing:0.5px;margin:8px 4px}
    .btn-primary{background:linear-gradient(135deg,#6B1010,#8B1A1A) !important;color:#ffffff !important;text-decoration:none !important}
    .btn-gold{background:linear-gradient(135deg,#B8902E,#D4A843);color:#1a1512}
    .divider{height:1px;background:#f0e8e0;margin:20px 0}
    .footer-area{background:#2C1A0E;padding:28px 40px;text-align:center}
    .footer-brand{font-size:16px;font-weight:700;color:#D4A843;margin-bottom:14px}
    .footer-contact-row{font-size:12px;color:rgba(255,255,255,0.65);margin-bottom:6px}
    .footer-contact-row a{color:rgba(255,255,255,0.65);text-decoration:none}
    .footer-hr{width:100%;height:1px;background:rgba(255,255,255,0.15);margin:14px 0}
    .footer-copy{font-size:10.5px;color:rgba(255,255,255,0.4);margin-top:4px;line-height:1.6}
    @media(max-width:600px){.body,.header,.footer-area{padding:24px 20px}.btn{display:block;text-align:center;margin:8px 0}}
  </style>
</head>
<body>
  <span style="display:none;max-height:0;overflow:hidden">${preheader}</span>
  <div class="email-wrap">
    <div class="card">
      <!-- HEADER -->
      <div class="header">
        ${LOGO_ATTACHMENT.length
          ? `<div class="header-logo-wrap"><img src="cid:${LOGO_CID}" class="header-logo" alt="MithaiKrishna"/></div>`
          : `<div class="header-logo-wrap"><span style="font-size:32px">🪔</span></div>`}
        <div class="header-name">Mithai<span class="krishna-script">Krishna</span></div>
        <div class="header-tagline">A Traditional 1950 Pure Ghee Sweets</div>
        <div class="header-divider"></div>
      </div>

      <!-- BODY -->
      <div class="body">
        ${body}
      </div>

      <!-- FOOTER -->
      <div class="footer-area">
        <div class="footer-brand">Mithai<span class="krishna-script" style="color:#D4A843">Krishna</span></div>
        <div class="footer-contact-row"><a href="mailto:mithaikrishna.sales@gmail.com">✉️ mithaikrishna.sales@gmail.com</a></div>
        <div class="footer-contact-row"><a href="tel:+919032275566">📞 +91 90322 75566</a></div>
        <div class="footer-hr"></div>
        <div class="footer-copy">© 2026 MithaiKrishna · Opp. ANR Shopping Mall, Dwaraka Nagar, Visakhapatnam 530016</div>
        <div class="footer-copy">Made with care in Visakhapatnam, Andhra Pradesh</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

// ── HELPERS ───────────────────────────────────────────────────────────────────
function orderId(id) { return `#MK-${String(id).padStart(5,'0')}`; }
function orderIdRaw(id) { return `MK-${String(id).padStart(5,'0')}`; }
function currFmt(v) { return `₹${(+v).toLocaleString('en-IN')}`; }

function itemsTable(items) {
  const rows = items.map(i => `
    <tr>
      <td>${i.name}<br><span style="font-size:12px;color:#7a7570">${i.weight||'500g'}</span></td>
      <td style="text-align:center">${i.quantity}</td>
      <td style="text-align:right">${currFmt(i.price)}</td>
      <td style="text-align:right;font-weight:700">${currFmt(i.price*i.quantity)}</td>
    </tr>`).join('');
  return `
    <table class="order-table">
      <thead><tr>
        <th>Product</th><th style="text-align:center">Qty</th>
        <th style="text-align:right">Price</th><th style="text-align:right">Total</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function orderInfoBox(order) {
  const disc = order.discount_amount > 0 ? `<p><strong>Coupon Discount:</strong> ${currFmt(order.discount_amount)} saved 🎉</p>` : '';
  return `
    <div class="highlight-box">
      <p><strong>Order ID:</strong> ${orderId(order.id)}</p>
      <p><strong>Payment:</strong> ${(order.payment_method||'COD').toUpperCase()}</p>
      <p><strong>Deliver to:</strong> ${order.delivery_address||'—'}</p>
      <p><strong>Phone:</strong> ${order.phone||order.customer_phone||'—'}</p>
      ${disc}
      <p><strong>Total:</strong> ${currFmt(order.total_amount)}</p>
    </div>`;
}

// ── 1. ORDER CONFIRMATION ─────────────────────────────────────────────────────
async function sendOrderConfirmation(order, items, userEmail) {
  const t = getTransporter();
  if (!t) return;
  try {
    const html = masterTemplate({
      title: `Order Confirmed ${orderId(order.id)} – MithaiKrishna`,
      preheader: `Your order ${orderId(order.id)} is confirmed! We are preparing your sweets.`,
      body: `
        <div class="greeting">🎉 Order Confirmed!</div>
        <p class="text">Hello <strong>${order.customer_name||'Customer'}</strong>,<br>
        Thank you for ordering from MithaiKrishna! Your order is confirmed and our master halwais are getting your fresh sweets ready. 🍬</p>

        ${orderInfoBox(order)}
        ${itemsTable(items)}

        <div class="divider"></div>
        <p class="text">We'll send you updates at every step. You can also track your order anytime:</p>
        <div style="text-align:center;margin:20px 0">
          <a href="${APP_URL}/track?id=${order.id}" class="btn btn-primary">📦 Track My Order</a>
        </div>
      `
    });
    await t.sendMail({
      from: `"MithaiKrishna 🪔" <${GMAIL_USER}>`,
      to: userEmail,
      subject: `✅ Order Confirmed ${orderId(order.id)} – Your sweets are being prepared!`,
      html,
      attachments: LOGO_ATTACHMENT
    });
    console.log('✅ Order confirmation email sent to', userEmail);
  } catch(e) { console.error('❌ Confirmation email failed:', e.message); }
}

// ── 2. STATUS UPDATE ─────────────────────────────────────────────────────────
async function sendStatusUpdate(order, userEmail) {
  const t = getTransporter();
  if (!t) return;
  try {
    const statusMap = {
      confirmed:        { emoji:'✅', label:'Order Confirmed',      color:'#3b82f6', msg:'Your order has been confirmed! Our halwais are preparing your sweets with pure ghee.' },
      preparing:        { emoji:'👨‍🍳', label:'Preparing Your Order', color:'#f59e0b', msg:'Our master halwais are handcrafting your sweets right now. Almost ready!' },
      out_for_delivery: { emoji:'🚚', label:'Out for Delivery',     color:'#8b5cf6', msg:'Your order is on its way! Our delivery partner is heading to your address.' },
      delivered:        { emoji:'🎉', label:'Delivered!',           color:'#22c55e', msg:'Your sweets have been delivered! We hope you enjoy every bite. 🍬' },
      cancelled:        { emoji:'❌', label:'Order Cancelled',      color:'#ef4444', msg:'Your order has been cancelled. If this was a mistake, please contact us immediately.' },
    };
    const s = statusMap[order.status] || { emoji:'📦', label:'Order Update', color:'#6b7280', msg:'Your order status has been updated.' };
    const trackBtn = order.status !== 'cancelled' ?
      `<div style="text-align:center;margin:20px 0">
        <a href="${APP_URL}/track?id=${order.id}" class="btn btn-primary">📦 Track Order</a>
      </div>` : '';
    const html = masterTemplate({
      title: `${s.label} – ${orderId(order.id)}`,
      preheader: `${s.emoji} ${s.label}: Your order ${orderId(order.id)} update.`,
      body: `
        <div class="greeting">${s.emoji} ${s.label}</div>
        <p class="text">Hello <strong>${order.customer_name||'Customer'}</strong>,</p>
        <p class="text">${s.msg}</p>
        <div class="highlight-box">
          <p><strong>Order ID:</strong> ${orderId(order.id)}</p>
          <p><strong>Status:</strong> <span style="color:${s.color};font-weight:700">${s.emoji} ${s.label}</span></p>
          ${order.tracking_number ? `<p><strong>Tracking #:</strong> <span style="color:#8B1A1A;font-weight:700">${order.tracking_number}</span>${order.courier ? ` (${order.courier})` : ''}</p>` : ''}
          <p><strong>Total:</strong> ${currFmt(order.total_amount)}</p>
        </div>
        ${trackBtn}
      `
    });
    await t.sendMail({
      from: `"MithaiKrishna 🪔" <${GMAIL_USER}>`,
      to: userEmail,
      subject: `${s.emoji} ${s.label} – Order ${orderId(order.id)}`,
      html,
      attachments: LOGO_ATTACHMENT
    });
    console.log('✅ Status email sent:', order.status, '→', userEmail);
  } catch(e) { console.error('❌ Status email failed:', e.message); }
}

// ── 3. ADMIN NEW ORDER ALERT ──────────────────────────────────────────────────
async function sendAdminNewOrder(order, items) {
  const t = getTransporter();
  if (!t) return;
  try {
    const html = masterTemplate({
      title: `New Order ${orderId(order.id)} – ₹${order.total_amount}`,
      preheader: `New order from ${order.customer_name||'Customer'} – ${currFmt(order.total_amount)}`,
      body: `
        <div class="greeting">🛒 New Order Received!</div>
        <p class="text">A new order just came in. Please prepare it promptly.</p>
        ${orderInfoBox({...order, customer_name: order.customer_name||'Guest'})}
        ${itemsTable(items)}
        <div style="text-align:center;margin:20px 0">
          <a href="${APP_URL}/admin" class="btn btn-gold">⚡ Open Admin Panel</a>
        </div>
      `
    });
    await t.sendMail({
      from: `"MithaiKrishna Orders 🪔" <${GMAIL_USER}>`,
      to: GMAIL_USER,
      subject: `🛒 New Order ${orderId(order.id)} – ${currFmt(order.total_amount)} from ${order.customer_name||'Customer'}`,
      html,
      attachments: LOGO_ATTACHMENT
    });
    console.log('✅ Admin order alert sent');
  } catch(e) { console.error('❌ Admin email failed:', e.message); }
}

// ── 4. PASSWORD RESET ─────────────────────────────────────────────────────────
async function sendPasswordReset(userEmail, userName, resetLink) {
  const t = getTransporter();
  if (!t) { console.log('Reset link:', resetLink); return; }
  try {
    const html = masterTemplate({
      title: 'Reset Your MithaiKrishna Password',
      preheader: 'Click the link inside to reset your password. Link valid for 1 hour.',
      body: `
        <div class="greeting">🔐 Password Reset</div>
        <p class="text">Hello <strong>${userName}</strong>,</p>
        <p class="text">We received a request to reset the password for your MithaiKrishna account.</p>
        <div class="highlight-box">
          <p>Click the button below to create a new password. This link is valid for <strong>1 hour</strong>.</p>
        </div>
        <div style="text-align:center;margin:24px 0">
          <a href="${resetLink}" class="btn btn-primary">🔐 Reset My Password →</a>
        </div>
        <div class="divider"></div>
        <p class="text" style="font-size:13px;color:#7a7570">
          If you didn't request a password reset, please ignore this email. Your password will remain unchanged.<br><br>
          For security, this link expires in 1 hour.
        </p>
      `
    });
    await t.sendMail({
      from: `"MithaiKrishna 🪔" <${GMAIL_USER}>`,
      to: userEmail,
      subject: '🔐 Reset Your MithaiKrishna Password',
      html,
      attachments: LOGO_ATTACHMENT
    });
    console.log('✅ Password reset email sent to', userEmail);
  } catch(e) { console.error('❌ Reset email failed:', e.message); }
}

// ── STARTUP TEST ──────────────────────────────────────────────────────────────
(async () => {
  const t = getTransporter();
  if (!t) return;
  try {
    await t.verify();
    console.log('✅ Gmail SMTP connected! Emails ready →', GMAIL_USER);
  } catch(e) {
    console.error('❌ Gmail SMTP failed:', e.message);
    console.error('   Check your App Password at myaccount.google.com/apppasswords');
    transporter = null;
  }
})();

// exports below

// ── 5. TICKET REPLY ───────────────────────────────────────────────────────────
async function sendTicketReply(ticket, replyText) {
  const t = getTransporter();
  if (!t) return;
  try {
    const statusLabel = { open:'Open', in_progress:'In Progress', resolved:'✅ Resolved', closed:'Closed' }[ticket.status] || ticket.status;
    const customerName = ticket.name || 'Customer';

    // Build the full conversation thread — falls back to just the original message +
    // this reply if no message history exists yet (older tickets predating this feature).
    let thread;
    try {
      thread = JSON.parse(ticket.messages || '[]');
    } catch(e) { thread = []; }
    if (!thread.length) {
      thread = [{ from: 'customer', text: ticket.message || '', time: ticket.created_at }];
      thread.push({ from: 'admin', text: replyText, time: new Date().toISOString() });
    }

    const threadHtml = thread.map(m => {
      const isAdmin = m.from === 'admin';
      const label = isAdmin ? 'MithaiKrishna Support' : customerName;
      const avatar = isAdmin
        ? (LOGO_ATTACHMENT.length ? `<img src="cid:${LOGO_CID}" style="width:16px;height:16px;border-radius:4px;object-fit:contain;vertical-align:middle;margin-right:2px"/>` : '🪔')
        : '🧑';
      const align = isAdmin ? 'flex-end' : 'flex-start';
      const bg = isAdmin ? '#fff8f5' : '#f5f0eb';
      const borderColor = isAdmin ? '#D4A843' : '#8B1A1A';
      return `
        <div style="display:flex;flex-direction:column;align-items:${align};margin-bottom:14px">
          <div style="font-size:11px;font-weight:800;color:#7a7570;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:5px;padding:0 4px">
            ${avatar} ${label}
          </div>
          <div style="background:${bg};border-left:4px solid ${borderColor};border-radius:0 10px 10px 0;padding:12px 16px;max-width:85%">
            <p style="font-size:14px;color:#1a1512;line-height:1.7;margin:0">${m.text}</p>
          </div>
        </div>`;
    }).join('');

    const html = masterTemplate({
      title: `Re: ${ticket.subject||'Your Support Ticket'} – MithaiKrishna`,
      preheader: `MithaiKrishna support replied to your ticket: ${ticket.subject||''}`,
      body: `
        <div class="greeting">✉️ Reply to Your Support Ticket</div>
        <p class="text">Hello <strong>${customerName}</strong>,</p>
        <p class="text">Our team has replied to your support ticket <strong>"${ticket.subject||'Support Request'}"</strong>. Here's the full conversation:</p>
        <div style="margin:18px 0">
          ${threadHtml}
        </div>
        <div style="background:#f5f0eb;border-radius:10px;padding:12px 16px;display:flex;align-items:center;gap:10px;margin-bottom:18px">
          <span style="font-size:16px">🎫</span>
          <div>
            <div style="font-size:11px;font-weight:700;color:#7a7570;text-transform:uppercase;letter-spacing:1px">Ticket Status</div>
            <div style="font-size:14px;font-weight:700;color:#1a1512;margin-top:2px">${statusLabel}</div>
          </div>
        </div>
      `
    });
    await t.sendMail({
      from: `"MithaiKrishna Support 🪔" <${GMAIL_USER}>`,
      to: ticket.email,
      subject: `Re: ${ticket.subject||'Your Support Ticket'} — MithaiKrishna`,
      html,
      attachments: LOGO_ATTACHMENT
    });
    console.log('✅ Ticket reply email sent to', ticket.email);
  } catch(e) { console.error('❌ Ticket reply email failed:', e.message); }
}

// ── 6. DAILY/WEEKLY SALES SUMMARY (sent to admin, not customer) ──────────────
async function sendSalesSummary({ periodLabel, orderCount, revenue, delivered, pending, cancelled, topProducts, recipient }) {
  const t = getTransporter();
  if (!t) return;
  const toEmail = recipient && recipient.trim() ? recipient.trim() : GMAIL_USER;
  try {
    const topRows = (topProducts||[]).map((p,i) => `
      <div class="drawer-item-row" style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f5ede0;font-size:14px">
        <span>${i+1}. ${p.name}</span>
        <strong>${p.qty} sold</strong>
      </div>`).join('') || '<p class="text" style="font-size:13px;color:#7a7570">No items sold in this period.</p>';

    const html = masterTemplate({
      title: `📊 Sales Summary — ${periodLabel}`,
      preheader: `${orderCount} orders, ${currFmt(revenue)} revenue — ${periodLabel}`,
      body: `
        <div class="greeting">📊 Your Sales Summary</div>
        <p class="text">Here's how MithaiKrishna performed <strong>${periodLabel}</strong>:</p>
        <div class="highlight-box">
          <p><strong>Total Orders:</strong> ${orderCount}</p>
          <p><strong>Total Revenue:</strong> ${currFmt(revenue)}</p>
          <p><strong>Delivered:</strong> ${delivered} &nbsp; | &nbsp; <strong>Pending:</strong> ${pending} &nbsp; | &nbsp; <strong>Cancelled:</strong> ${cancelled}</p>
        </div>
        <p class="text" style="font-size:11px;font-weight:800;color:#7a7570;text-transform:uppercase;letter-spacing:1px;margin-top:20px">Top Products</p>
        ${topRows}
        <div style="text-align:center;margin:24px 0">
          <a href="${APP_URL}/admin" class="btn btn-primary">📋 Open Admin Panel</a>
        </div>
      `
    });
    await t.sendMail({
      from: `"MithaiKrishna Reports 🪔" <${GMAIL_USER}>`,
      to: toEmail,
      subject: `📊 Sales Summary — ${periodLabel}: ${orderCount} orders, ${currFmt(revenue)}`,
      html,
      attachments: LOGO_ATTACHMENT
    });
    console.log('✅ Sales summary email sent to', toEmail, 'for', periodLabel);
  } catch(e) { console.error('❌ Sales summary email failed:', e.message); }
}

module.exports = { sendOrderConfirmation, sendStatusUpdate, sendAdminNewOrder, sendPasswordReset, sendTicketReply, sendSalesSummary };
