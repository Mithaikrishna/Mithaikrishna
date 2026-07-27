const express = require('express');
const router = express.Router();
const { query, run } = require('../database');

// Auto-fix type column
try { run('ALTER TABLE products ADD COLUMN type TEXT DEFAULT "sweet"'); } catch(e) {}
try { run('UPDATE products SET type = "sweet" WHERE type IS NULL OR type = ""'); } catch(e) {}

router.get('/', (req, res) => {
  try {
    const { q, type } = req.query;
    if (!q || q.trim().length < 2) return res.json({ products: [], suggestions: [], total: 0 });

    // Split into individual words so word order doesn't matter — each word
    // just needs to appear somewhere in name/description/category.
    const words = q.trim().split(/\s+/).filter(Boolean);
    const wordClauses = words.map(() => '(p.name LIKE ? OR p.description LIKE ? OR c.name LIKE ?)').join(' AND ');
    const params = [];
    words.forEach(w => { const t = `%${w}%`; params.push(t, t, t); });

    let sql = `SELECT p.*, c.name as category_name FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_available = 1 AND (${wordClauses})`;
    if (type) { sql += ' AND p.type = ?'; params.push(type); }
    sql += ' ORDER BY p.is_featured DESC, p.name ASC LIMIT 20';
    const products = query(sql, params);

    const fullTerm = `%${q.trim()}%`;
    const suggestions = query(
      `SELECT DISTINCT p.name FROM products p WHERE p.is_available=1 AND p.name LIKE ? LIMIT 8`, [fullTerm]
    ).map(r => r.name);
    res.json({ products, suggestions, total: products.length });
  } catch(e) {
    console.error(e);
    res.json({ products: [], suggestions: [], total: 0 });
  }
});

module.exports = router;
