const express = require('express');
const router = express.Router();
const { query, run } = require('../database');
const { adminMiddleware } = require('../middleware/auth');

// Auto create variants table
try {
  run(`CREATE TABLE IF NOT EXISTS product_variants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    weight TEXT NOT NULL,
    price REAL NOT NULL,
    stock INTEGER DEFAULT 100,
    is_available INTEGER DEFAULT 1
  )`);
} catch(e) {}

// Get all variants for admin - MUST be before /:productId to avoid "admin" being treated as a productId
router.get('/admin/all', adminMiddleware, (req, res) => {
  try {
    const variants = query(`
      SELECT pv.*, p.name as product_name, p.category_id, c.name as category_name FROM product_variants pv
      JOIN products p ON pv.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_available=1
      ORDER BY c.name, p.name, pv.price ASC`);
    res.json(variants);
  } catch(e) { res.json([]); }
});

// Get variants for a product
// Bulk fetch variants for multiple products at once
router.get('/bulk', (req, res) => {
  try {
    const ids = (req.query.ids || '').split(',').map(Number).filter(Boolean);
    if (!ids.length) return res.json({});
    const placeholders = ids.map(() => '?').join(',');
    const variants = query(
      `SELECT * FROM product_variants WHERE product_id IN (${placeholders}) AND is_available=1 ORDER BY price ASC`,
      ids
    );
    // Group by product_id
    const grouped = {};
    variants.forEach(v => {
      if (!grouped[v.product_id]) grouped[v.product_id] = [];
      grouped[v.product_id].push(v);
    });
    res.json(grouped);
  } catch(e) { res.json({}); }
});

router.get('/:productId', (req, res) => {
  try {
    const variants = query(
      'SELECT * FROM product_variants WHERE product_id=? AND is_available=1 ORDER BY price ASC',
      [req.params.productId]
    );
    res.json(variants);
  } catch(e) { res.json([]); }
});

// Get all products with variants (for shop)
router.get('/product/:productId/all', (req, res) => {
  try {
    const product = query('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE p.id=?', [req.params.productId]);
    const variants = query('SELECT * FROM product_variants WHERE product_id=? AND is_available=1 ORDER BY price ASC', [req.params.productId]);
    if (!product.length) return res.json({ error: 'Not found' });
    res.json({ ...product[0], variants });
  } catch(e) { res.json({ error: e.message }); }
});

// Admin: add/update variant
router.post('/', adminMiddleware, (req, res) => {
  try {
    const { product_id, weight, price, stock } = req.body;
    if (!product_id || !weight || !price) return res.json({ error: 'product_id, weight and price required' });
    run('INSERT INTO product_variants (product_id, weight, price, stock) VALUES (?,?,?,?)',
      [product_id, weight, price, stock || 100]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

router.put('/:id', adminMiddleware, (req, res) => {
  try {
    const { weight, price, stock, is_available } = req.body;
    run('UPDATE product_variants SET weight=?, price=?, stock=?, is_available=? WHERE id=?',
      [weight, price, stock || 100, is_available ? 1 : 0, req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

router.delete('/:id', adminMiddleware, (req, res) => {
  run('UPDATE product_variants SET is_available=0 WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;
