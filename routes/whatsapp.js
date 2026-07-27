const express = require('express');
const router = express.Router();
const { adminMiddleware } = require('../middleware/auth');
const { query } = require('../database');

// WhatsApp via wa.me deep link (no API key needed!)
// For production use Twilio or WATI API

router.get('/order-link/:orderId', adminMiddleware, (req, res) => {
  try {
    const orders = query(`SELECT o.*, u.name as customer_name FROM orders o LEFT JOIN users u ON o.user_id=u.id WHERE o.id=?`, [req.params.orderId]);
    if (!orders.length) return res.json({ error: 'Order not found' });
    const order = orders[0];
    const items = query(`SELECT oi.*, p.name FROM order_items oi JOIN products p ON oi.product_id=p.id WHERE oi.order_id=?`, [req.params.orderId]);
    const itemsList = items.map(i => `• ${i.name} x${i.quantity}`).join('\n');
    const statusEmoji = { pending:'⏳', confirmed:'✅', preparing:'👨‍🍳', out_for_delivery:'🚚', delivered:'🎉', cancelled:'❌' };
    const message = `🪔 *MithaiKrishna*\nOrder Update 📦\n\nHello ${order.customer_name||'Customer'}! 🙏\n\nYour Order *#MK-${String(order.id).padStart(5,'0')}* status:\n*${statusEmoji[order.status]||''} ${order.status.toUpperCase().replace(/_/g,' ')}*\n\n*Items:*\n${itemsList}\n\n*Total: ₹${order.total_amount}*\n\nThank you for choosing MithaiKrishna! 🍬\nFor queries: +91 99999 99999`;
    const phone = (order.phone||'').replace(/\D/g,'');
    const waLink = phone ? `https://wa.me/${phone.startsWith('91')?phone:'91'+phone}?text=${encodeURIComponent(message)}` : null;
    res.json({ success: true, waLink, message, phone });
  } catch(e) {
    res.json({ error: e.message });
  }
});

// Generate WhatsApp message for any custom text
router.post('/send', adminMiddleware, (req, res) => {
  const { phone, message } = req.body;
  if (!phone || !message) return res.json({ error: 'Phone and message required' });
  const cleanPhone = phone.replace(/\D/g,'');
  const fullPhone = cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone;
  const waLink = `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
  res.json({ success: true, waLink });
});

module.exports = router;
