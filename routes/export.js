const express = require('express');
const router = express.Router();
const XLSX = require('xlsx');
const { query } = require('../database');
const { adminMiddleware } = require('../middleware/auth');

router.get('/orders', adminMiddleware, (req, res) => {
  try {
    const orders = query(`
      SELECT o.id as 'Order ID', u.name as 'Customer', u.email as 'Email',
             o.phone as 'Phone', o.total_amount as 'Amount (₹)',
             o.status as 'Status', o.payment_method as 'Payment',
             o.delivery_address as 'Delivery Address',
             o.notes as 'Notes', o.created_at as 'Order Date'
      FROM orders o LEFT JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC`);

    const orderItems = query(`
      SELECT oi.order_id as 'Order ID', p.name as 'Product',
             oi.quantity as 'Qty', oi.price as 'Price (₹)',
             (oi.quantity * oi.price) as 'Subtotal (₹)'
      FROM order_items oi JOIN products p ON oi.product_id = p.id`);

    const wb = XLSX.utils.book_new();

    const ws1 = XLSX.utils.json_to_sheet(orders);
    ws1['!cols'] = [8,20,25,15,12,15,12,30,20,20].map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws1, 'Orders');

    const ws2 = XLSX.utils.json_to_sheet(orderItems);
    ws2['!cols'] = [10,25,8,12,12].map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws2, 'Order Items');

    // Summary sheet
    const summary = query(`
      SELECT 
        COUNT(*) as 'Total Orders',
        SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) as 'Delivered',
        SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) as 'Pending',
        SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) as 'Cancelled',
        SUM(CASE WHEN status!='cancelled' THEN total_amount ELSE 0 END) as 'Total Revenue (₹)'
      FROM orders`);
    const ws3 = XLSX.utils.json_to_sheet(summary);
    XLSX.utils.book_append_sheet(wb, ws3, 'Summary');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = `MithaiKrishna_Orders_${new Date().toISOString().split('T')[0]}.xlsx`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch(e) {
    console.error(e);
    res.json({ error: e.message });
  }
});

router.get('/products', adminMiddleware, (req, res) => {
  try {
    const products = query(`
      SELECT p.id as 'ID', p.name as 'Product Name', c.name as 'Category',
             p.price as 'Price (₹)', p.weight as 'Weight', p.stock as 'Stock',
             p.is_featured as 'Featured', p.is_available as 'Available',
             p.description as 'Description', p.created_at as 'Added On'
      FROM products p LEFT JOIN categories c ON p.category_id = c.id
      ORDER BY p.id`);
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(products);
    ws['!cols'] = [6,25,15,12,10,8,8,10,40,20].map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, 'Products');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = `MithaiKrishna_Products_${new Date().toISOString().split('T')[0]}.xlsx`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch(e) {
    res.json({ error: e.message });
  }
});

module.exports = router;
