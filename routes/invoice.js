const express = require('express');
const router = express.Router();
const { query } = require('../database');
const { adminMiddleware } = require('../middleware/auth');

// ── SHIPPING LABEL (small sticker format, for pasting on the package) ──
// Admin-only — internal packing/dispatch tool, not shown to customers.
router.get('/:id/label', adminMiddleware, (req, res) => {
  const order = query(`
    SELECT o.*, u.name as customer_name
    FROM orders o LEFT JOIN users u ON o.user_id = u.id WHERE o.id = ?`, [req.params.id]);
  if (!order.length) return res.status(404).send('<h1>Order not found</h1>');
  const o = order[0];
  const orderId = '#MK-' + String(o.id).padStart(5,'0');

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>Shipping Label ${orderId} – MithaiKrishna</title>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700;800&display=swap" rel="stylesheet"/>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'DM Sans',sans-serif;background:#f5f0eb;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:32px 16px}
    .lbl-actions{display:flex;gap:12px;margin-bottom:24px}
    .lbl-actions button{padding:11px 24px;border-radius:30px;font-family:'DM Sans',sans-serif;font-size:13px;font-weight:700;cursor:pointer;border:none;background:#8B1A1A;color:white}
    .lbl-actions button:hover{background:#6B1010}

    /* Label: standard 4in x 6in shipping label size */
    .label{width:4in;height:6in;background:white;border:2px solid #1a1512;border-radius:10px;padding:24px;display:flex;flex-direction:column;box-shadow:0 4px 20px rgba(0,0,0,0.12)}
    .lbl-brand{text-align:center;padding-bottom:14px;border-bottom:2px dashed #ccc;margin-bottom:16px}
    .lbl-brand-name{font-size:18px;font-weight:800;color:#8B1A1A}
    .lbl-brand-sub{font-size:9px;color:#7a7570;letter-spacing:1.5px;text-transform:uppercase;margin-top:2px}
    .lbl-order-id{text-align:center;background:#f5f0eb;border-radius:8px;padding:10px;margin-bottom:18px}
    .lbl-order-id-label{font-size:9px;font-weight:800;color:#7a7570;text-transform:uppercase;letter-spacing:1.5px}
    .lbl-order-id-val{font-size:22px;font-weight:800;color:#1a1512;letter-spacing:1px;margin-top:2px}
    .lbl-section{margin-bottom:16px}
    .lbl-section-label{font-size:9px;font-weight:800;color:#7a7570;text-transform:uppercase;letter-spacing:1.5px;margin-bottom:5px}
    .lbl-name{font-size:20px;font-weight:800;color:#1a1512;line-height:1.3}
    .lbl-address{font-size:16px;font-weight:600;color:#1a1512;line-height:1.5;margin-top:4px}
    .lbl-phone{font-size:17px;font-weight:700;color:#1a1512;margin-top:10px}
    .lbl-footer{margin-top:auto;text-align:center;font-size:9px;color:#9a9590;padding-top:12px;border-top:1px solid #eee}

    @media print {
      body{background:white;padding:0}
      .lbl-actions{display:none}
      .label{box-shadow:none;border:2px solid #1a1512}
      @page{size:4in 6in;margin:0}
    }
  </style>
</head>
<body>

<div class="lbl-actions no-print">
  <button onclick="window.print()">🖨️ Print Label</button>
</div>

<div class="label">
  <div class="lbl-brand">
    <div class="lbl-brand-name">🪔 MithaiKrishna</div>
    <div class="lbl-brand-sub">Handle With Care · Fresh Sweets</div>
  </div>

  <div class="lbl-order-id">
    <div class="lbl-order-id-label">Order</div>
    <div class="lbl-order-id-val">${orderId}</div>
  </div>

  <div class="lbl-section">
    <div class="lbl-section-label">Deliver To</div>
    <div class="lbl-name">${o.customer_name || 'Customer'}</div>
    <div class="lbl-address">${(o.delivery_address||'').replace(/,/g,',<br>')}</div>
    <div class="lbl-phone">📞 ${o.phone || '—'}</div>
  </div>

  <div class="lbl-footer">MithaiKrishna · Visakhapatnam, Andhra Pradesh</div>
</div>

</body>
</html>`);
});

router.get('/:id', (req, res) => {
  const order = query(`
    SELECT o.*, u.name as customer_name, u.email as customer_email, u.phone as customer_phone
    FROM orders o LEFT JOIN users u ON o.user_id = u.id WHERE o.id = ?`, [req.params.id]);
  if (!order.length) return res.status(404).send('<h1>Order not found</h1>');
  const o = order[0];
  const items = query(`
    SELECT oi.*, p.name, p.weight FROM order_items oi
    JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?`, [o.id]);
  const orderId = '#MK-' + String(o.id).padStart(5,'0');
  const date = new Date(o.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'});
  const subtotal = o.total_amount + (o.discount_amount || 0);

  const fromAdmin = req.query.from === 'admin';
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>Invoice ${orderId} – MithaiKrishna</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet"/>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'DM Sans',sans-serif;background:#f5f0eb;color:#1a1512;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:32px 16px}
    
    .inv-actions{display:flex;gap:12px;margin-bottom:24px;flex-wrap:wrap;justify-content:center}
    .inv-actions button,.inv-actions a{padding:11px 24px;border-radius:30px;font-family:'DM Sans',sans-serif;font-size:13px;font-weight:700;cursor:pointer;text-decoration:none;transition:all 0.2s;display:flex;align-items:center;gap:7px}
    .btn-print{background:#8B1A1A;color:white;border:none}
    .btn-print:hover{background:#6B1010}

    .invoice{background:white;width:100%;max-width:720px;border-radius:16px;overflow:hidden;box-shadow:0 4px 32px rgba(0,0,0,0.1)}

    /* HEADER */
    .inv-header{background:linear-gradient(135deg,#6B1010,#8B1A1A);padding:36px 40px;display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:20px}
    .inv-brand{color:white}
    .inv-logo{display:flex;align-items:center;gap:14px;margin-bottom:10px}
    .inv-logo-wrap{width:56px;height:56px;border-radius:14px;background:rgba(255,255,255,0.12);display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .inv-logo img{width:48px;height:48px;object-fit:contain;border-radius:10px}
    .inv-brand-name{font-family:'Cormorant Garamond',serif;font-size:26px;font-weight:700;color:#D4A843}
    .inv-brand-sub{font-size:10px;color:rgba(255,255,255,0.6);letter-spacing:2px;text-transform:uppercase;margin-top:2px}
    .inv-brand-addr{font-size:12px;color:rgba(255,255,255,0.7);margin-top:8px;line-height:1.6}

    .inv-title-box{text-align:right}
    .inv-title{font-family:'Cormorant Garamond',serif;font-size:36px;font-weight:700;color:#D4A843;letter-spacing:2px}
    .inv-num{font-size:15px;font-weight:700;color:white;margin-top:4px}
    .inv-date{font-size:12px;color:rgba(255,255,255,0.7);margin-top:4px}
    .inv-status{display:inline-block;margin-top:8px;padding:5px 16px;border-radius:20px;font-size:11px;font-weight:800;background:rgba(212,168,67,0.2);color:#D4A843;border:1px solid rgba(212,168,67,0.4)}

    /* BILL TO */
    .inv-body{padding:32px 40px}
    .inv-parties{display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-bottom:28px;padding-bottom:24px;border-bottom:1.5px solid #f0e8e0}
    .party-label{font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#7a7570;margin-bottom:8px}
    .party-name{font-size:15px;font-weight:700;color:#1a1512;margin-bottom:3px}
    .party-detail{font-size:13px;color:#4a4540;line-height:1.7}

    /* ITEMS TABLE */
    .inv-table{width:100%;border-collapse:collapse;margin-bottom:24px}
    .inv-table thead tr{background:#f5f0eb}
    .inv-table th{padding:11px 14px;text-align:left;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#7a7570}
    .inv-table th:last-child{text-align:right}
    .inv-table td{padding:12px 14px;font-size:14px;color:#1a1512;font-weight:500;border-bottom:1px solid #f5ede0}
    .inv-table td:last-child{text-align:right;font-weight:700}
    .inv-table tr:last-child td{border:none}
    .inv-table .item-name{font-weight:700;color:#1a1512}
    .inv-table .item-sub{font-size:11px;color:#7a7570;margin-top:2px}

    /* TOTALS */
    .inv-totals{display:flex;justify-content:flex-end;margin-bottom:24px}
    .totals-box{width:280px}
    .total-row{display:flex;justify-content:space-between;padding:8px 0;font-size:14px;color:#4a4540;font-weight:600;border-bottom:1px solid #f5ede0}
    .total-row:last-child{font-size:17px;font-weight:800;color:#8B1A1A;border:none;padding-top:12px;margin-top:4px}
    .total-row.discount{color:#16a34a}

    /* FOOTER */
    .inv-footer{background:#f5f0eb;padding:20px 40px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;border-top:1.5px solid #e8ddd0}
    .inv-footer-note{font-size:11px;color:#7a7570;line-height:1.6}
    .inv-footer-qr{text-align:center}
    .inv-footer-qr div{font-size:10px;color:#7a7570;margin-top:4px}

    /* WATERMARK for delivered */
    .inv-paid-stamp{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-15deg);font-size:72px;font-weight:900;color:rgba(34,197,94,0.08);pointer-events:none;white-space:nowrap;font-family:'DM Sans',sans-serif;letter-spacing:4px}

    @media print {
      body{background:white;padding:0}
      .inv-actions{display:none}
      .invoice{border-radius:0;box-shadow:none;max-width:100%}
    }
    @media(max-width:600px){
      .inv-header,.inv-body,.inv-footer{padding:24px 20px}
      .inv-parties{grid-template-columns:1fr}
      .inv-totals{justify-content:stretch}
      .totals-box{width:100%}
      .inv-title{font-size:26px}
    }
  </style>
</head>
<body>

<div class="inv-actions no-print">
  <button class="btn-print" onclick="window.print()">🖨️ Print Invoice</button>
</div>

<div class="invoice" style="position:relative">
  ${o.status === 'delivered' ? '<div class="inv-paid-stamp">DELIVERED</div>' : ''}

  <!-- HEADER -->
  <div class="inv-header">
    <div class="inv-brand">
      <div class="inv-logo">
        <div class="inv-logo-wrap"><img src="/images/logo.png" onerror="this.style.display='none'" alt="MK"/></div>
        <div>
          <div class="inv-brand-name">MithaiKrishna</div>
          <div class="inv-brand-sub">A Sweet Tradition Since 1950</div>
        </div>
      </div>
      <div class="inv-brand-addr">
        Opp. ANR Shopping Mall, Dwaraka Nagar<br>
        Visakhapatnam – 530016, Andhra Pradesh<br>
        📞 +91 90322 75566 | mithaikrishna.sales@gmail.com
      </div>
    </div>
    <div class="inv-title-box">
      <div class="inv-title">INVOICE</div>
      <div class="inv-num">${orderId}</div>
      <div class="inv-date">Date: ${date}</div>
      <div class="inv-status">${o.status.replace(/_/g,' ').toUpperCase()}</div>
    </div>
  </div>

  <!-- BODY -->
  <div class="inv-body">

    <!-- BILL TO / SHIP TO -->
    <div class="inv-parties">
      <div>
        <div class="party-label">Bill To</div>
        <div class="party-name">${o.customer_name || 'Customer'}</div>
        <div class="party-detail">
          ${o.customer_email ? o.customer_email + '<br>' : ''}
          ${o.customer_phone || o.phone || ''}
        </div>
      </div>
      <div>
        <div class="party-label">Deliver To</div>
        <div class="party-detail" style="font-size:14px;color:#1a1512">${(o.delivery_address||'').replace(/,/g,',<br>')}</div>
        ${o.tracking_number ? `<div style="margin-top:8px;font-size:12px;color:#7a7570">Tracking: <strong style="color:#8B1A1A">${o.tracking_number}</strong>${o.courier ? ' ('+o.courier+')' : ''}</div>` : ''}
      </div>
    </div>

    <!-- ITEMS TABLE -->
    <table class="inv-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Item</th>
          <th>Weight</th>
          <th>Qty</th>
          <th>Price</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((item, i) => `
        <tr>
          <td style="color:#7a7570;font-size:12px">${i+1}</td>
          <td><div class="item-name">${item.name}</div></td>
          <td><span style="background:#f5f0eb;padding:3px 8px;border-radius:5px;font-size:11px;font-weight:700">${item.weight||'500g'}</span></td>
          <td style="text-align:center">${item.quantity}</td>
          <td>₹${item.price}</td>
          <td>₹${item.price * item.quantity}</td>
        </tr>`).join('')}
      </tbody>
    </table>

    <!-- TOTALS -->
    <div class="inv-totals">
      <div class="totals-box">
        <div class="total-row"><span>Subtotal</span><span>₹${subtotal.toFixed(0)}</span></div>
        ${o.discount_amount > 0 ? `<div class="total-row discount"><span>Coupon (${o.coupon_code||''})</span><span>−₹${o.discount_amount}</span></div>` : ''}
        <div class="total-row"><span>Delivery Charges</span><span style="color:#16a34a;font-weight:700">FREE</span></div>
        <div class="total-row"><span>Total Amount</span><span>₹${o.total_amount}</span></div>
      </div>
    </div>

    <!-- PAYMENT INFO -->
    <div style="background:#f5f0eb;border-radius:10px;padding:14px 18px;display:flex;align-items:center;gap:12px;margin-bottom:8px">
      <span style="font-size:20px">💳</span>
      <div>
        <div style="font-size:12px;font-weight:700;color:#7a7570;text-transform:uppercase;letter-spacing:1px">Payment Method</div>
        <div style="font-size:14px;font-weight:700;color:#1a1512;margin-top:2px">${(o.payment_method||'cod').toUpperCase() === 'COD' ? '💵 Cash on Delivery' : (o.payment_method||'').toUpperCase()}</div>
      </div>
    </div>

  </div>

  <!-- FOOTER -->
  <div class="inv-footer">
    <div class="inv-footer-note">
      <strong style="color:#8B1A1A">MithaiKrishna</strong> – A Traditional 1950 Pure Ghee Sweets<br>
      Thank you for your order! For queries: mithaikrishna.sales@gmail.com<br>
      <span style="color:#9a9590">This is a computer-generated invoice. No signature required.</span>
    </div>
    <div style="text-align:right">
      <div style="font-size:11px;color:#7a7570">Order placed on ${date}</div>
      <div style="font-size:11px;color:#7a7570;margin-top:2px">GSTIN: Not Applicable (Below threshold)</div>
      <div style="font-size:18px;margin-top:8px">🪔</div>
    </div>
  </div>

</div>

</body>
</html>`);
});

module.exports = router;
