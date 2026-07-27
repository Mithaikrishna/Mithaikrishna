const nodemailer = require('nodemailer');
let transporter = null;

function getTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({ service:'gmail', auth:{ user:process.env.EMAIL_USER, pass:process.env.EMAIL_PASS } });
  return transporter;
}

const statusMessages = {
  pending:          { subject:'✅ Order Received!', emoji:'🎉', msg:'We have received your order and it\'s being reviewed.' },
  confirmed:        { subject:'✅ Order Confirmed!', emoji:'✅', msg:'Your order has been confirmed by our team.' },
  preparing:        { subject:'👨‍🍳 Your Mithai is Being Prepared!', emoji:'👨‍🍳', msg:'Our halwais are crafting your fresh mithai with pure ghee!' },
  out_for_delivery: { subject:'🚚 Out for Delivery!', emoji:'🚚', msg:'Your sweet package is on the way!' },
  delivered:        { subject:'🎉 Delivered! Enjoy!', emoji:'🎉', msg:'Your MithaiKrishna order has been delivered. Enjoy every sweet bite!' },
  cancelled:        { subject:'❌ Order Cancelled', emoji:'❌', msg:'Your order has been cancelled. If you paid online, refund will be processed in 3-5 days.' }
};

async function sendOrderEmail(toEmail, customerName, orderId, status, items=[], total=0, deliveryAddress='') {
  const t = getTransporter();
  if (!t) { console.log('[Email] Not configured — skipping'); return; }
  const info = statusMessages[status] || { subject:`Order #${orderId} Update`, emoji:'📦', msg:`Status: ${status}` };
  const itemRows = items.map(i => `<tr><td style="padding:10px 14px;border-bottom:1px solid #f5ece0;color:#2C1A0E">${i.name}</td><td style="padding:10px 14px;border-bottom:1px solid #f5ece0;text-align:center">${i.quantity}</td><td style="padding:10px 14px;border-bottom:1px solid #f5ece0;text-align:right;color:#8B1A1A;font-weight:600">₹${i.price*i.quantity}</td></tr>`).join('');
  const html = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#FFF8F0;font-family:Arial,sans-serif">
  <div style="max-width:580px;margin:0 auto;padding:24px 16px">
    <div style="background:linear-gradient(135deg,#6B1010,#8B1A1A);border-radius:16px 16px 0 0;padding:32px;text-align:center">
      <h1 style="color:#D4A843;font-size:28px;margin:0;font-family:Georgia,serif">🪔 MithaiKrishna</h1>
      <p style="color:rgba(255,255,255,0.8);font-size:12px;letter-spacing:2px;margin-top:6px">A TRADITIONAL 1950 PURE GHEE SWEETS</p>
    </div>
    <div style="background:white;padding:28px;text-align:center;border-left:4px solid #D4A843;border-right:4px solid #D4A843">
      <div style="font-size:52px;margin-bottom:12px">${info.emoji}</div>
      <h2 style="color:#8B1A1A;font-size:22px;margin:0 0 10px;font-family:Georgia,serif">${info.subject}</h2>
      <p style="color:#5C3A1A;font-size:14px;line-height:1.7;margin:0">${info.msg}</p>
    </div>
    <div style="background:#FFF8F0;padding:20px 28px;border-left:4px solid #D4A843;border-right:4px solid #D4A843">
      <p style="color:#8B6347;font-size:13px;margin:0 0 4px">Hello <strong style="color:#2C1A0E">${customerName}</strong> 🙏</p>
      <p style="color:#8B6347;font-size:13px;margin:0">Order: <strong style="color:#8B1A1A">#MK-${String(orderId).padStart(5,'0')}</strong></p>
      ${deliveryAddress?`<p style="color:#8B6347;font-size:13px;margin:6px 0 0">📍 ${deliveryAddress}</p>`:''}
    </div>
    ${items.length?`<div style="background:white;padding:0 28px 20px;border-left:4px solid #D4A843;border-right:4px solid #D4A843">
      <table style="width:100%;border-collapse:collapse">
        <thead><tr style="background:#8B1A1A"><th style="padding:10px 14px;color:#D4A843;text-align:left;font-size:12px">Item</th><th style="padding:10px 14px;color:#D4A843;text-align:center;font-size:12px">Qty</th><th style="padding:10px 14px;color:#D4A843;text-align:right;font-size:12px">Amount</th></tr></thead>
        <tbody>${itemRows}</tbody>
        <tfoot><tr><td colspan="2" style="padding:12px 14px;font-weight:700;color:#2C1A0E">Total</td><td style="padding:12px 14px;font-weight:700;color:#8B1A1A;text-align:right;font-size:16px">₹${total}</td></tr></tfoot>
      </table></div>`:''}
    <div style="background:#6B1010;border-radius:0 0 16px 16px;padding:24px;text-align:center">
      <p style="color:rgba(255,255,255,0.8);font-size:13px;margin:0 0 8px">Questions? Call <strong style="color:#D4A843">+91 99999 99999</strong></p>
      <p style="color:rgba(255,255,255,0.5);font-size:12px;margin:0">© 2024 MithaiKrishna, Hyderabad</p>
    </div>
  </div></body></html>`;
  try {
    await t.sendMail({ from:`"MithaiKrishna 🪔" <${process.env.EMAIL_USER}>`, to:toEmail, subject:`${info.subject} | #MK-${String(orderId).padStart(5,'0')}`, html });
    console.log('[Email] Sent to', toEmail);
  } catch(e) { console.error('[Email] Error:', e.message); }
}

async function sendContactReply(toEmail, name) {
  const t = getTransporter();
  if (!t) return;
  await t.sendMail({ from:`"MithaiKrishna 🪔" <${process.env.EMAIL_USER}>`, to:toEmail, subject:'We received your message! | MithaiKrishna',
    html:`<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;background:#FFF8F0;padding:32px;border-radius:12px">
      <h2 style="color:#8B1A1A;font-family:Georgia,serif">🪔 MithaiKrishna</h2>
      <p>Hello <strong>${name}</strong> 🙏</p>
      <p style="color:#5C3A1A;line-height:1.7">Thank you for contacting us! We'll get back to you within 24 hours.</p>
      <p>For urgent queries: <strong style="color:#8B1A1A">+91 99999 99999</strong></p>
    </div>` });
}

module.exports = { sendOrderEmail, sendContactReply };
