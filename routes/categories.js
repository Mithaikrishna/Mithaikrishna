const express = require('express');
const router = express.Router();
const { query, run } = require('../database');
const { adminMiddleware } = require('../middleware/auth');

router.get('/', (req, res) => {
  const cats = query('SELECT c.*, COUNT(p.id) as product_count FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.is_available=1 GROUP BY c.id');
  res.json(cats);
});

router.post('/', adminMiddleware, (req, res) => {
  const { name, description, image, photo } = req.body;
  if (!name) return res.json({ error: 'Name required' });
  run('INSERT INTO categories (name, description, image, photo) VALUES (?,?,?,?)', [name, description||'', image||'🍬', photo||'']);
  res.json({ success: true });
});

router.put('/:id', adminMiddleware, (req, res) => {
  const { name, description, image, photo } = req.body;
  if (!name) return res.json({ error: 'Name required' });
  run('UPDATE categories SET name=?, description=?, image=?, photo=? WHERE id=?', [name, description||'', image||'🍬', photo||'', req.params.id]);
  res.json({ success: true });
});

router.delete('/:id', adminMiddleware, (req, res) => {
  const products = query('SELECT COUNT(*) as cnt FROM products WHERE category_id=? AND is_available=1', [req.params.id]);
  if (products[0].cnt > 0) return res.json({ error: `Cannot delete — ${products[0].cnt} active products in this category` });
  run('DELETE FROM categories WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;
