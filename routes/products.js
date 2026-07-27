const express = require('express');
const router = express.Router();
const { query, run } = require('../database');
const { adminMiddleware } = require('../middleware/auth');

// Admin: get ALL products (including hidden)
// TEMP: No-auth products for admin panel debug
router.get('/admin/all-public', (req, res) => {
  try {
    let sql = `SELECT p.*, c.name as category_name 
      FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE 1=1`;
    const params = [];
    if (req.query.search) {
      sql += ` AND (p.name LIKE ? OR p.description LIKE ?)`;
      params.push('%'+req.query.search+'%', '%'+req.query.search+'%');
    }
    sql += ` ORDER BY p.is_featured DESC, p.name ASC`;
    res.json(query(sql, params));
  } catch(e) { res.json([]); }
});

router.get('/admin/all',  (req, res) => {
  try {
    let sql = `SELECT p.*, c.name as category_name 
      FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE 1=1`;
    const params = [];
    if (req.query.search) {
      sql += ` AND (p.name LIKE ? OR p.description LIKE ?)`;
      params.push('%'+req.query.search+'%', '%'+req.query.search+'%');
    }
    sql += ` ORDER BY p.is_featured DESC, p.name ASC`;
    res.json(query(sql, params));
  } catch(e) { res.json([]); }
});

// Get all products with filters
router.get('/', (req, res) => {
  try {
    let sql = `SELECT p.*, c.name as category_name 
      FROM products p LEFT JOIN categories c ON p.category_id=c.id 
      WHERE p.is_available=1`;
    const params = [];

    if (req.query.type && req.query.type !== 'all') {
      sql += ` AND p.type=?`; params.push(req.query.type);
    }
    if (req.query.category || req.query.cat) {
      sql += ` AND p.category_id=?`; params.push(req.query.category || req.query.cat);
    }
    if (req.query.featured === '1') {
      sql += ` AND p.is_featured=1`;
    }
    if (req.query.search) {
      sql += ` AND (p.name LIKE ? OR p.description LIKE ?)`;
      params.push('%'+req.query.search+'%', '%'+req.query.search+'%');
    }
    sql += ` ORDER BY p.is_featured DESC, p.id DESC`;
    if (req.query.limit) { sql += ` LIMIT ?`; params.push(parseInt(req.query.limit)); }

    res.json(query(sql, params));
  } catch(e) { console.error(e); res.json([]); }
});

router.get('/categories', (req, res) => {
  try {
    let sql = `SELECT c.*, COUNT(p.id) as product_count FROM categories c LEFT JOIN products p ON p.category_id=c.id AND p.is_available=1`;
    const params = [];
    if (req.query.type && req.query.type !== 'all') { sql += ` AND p.type=?`; params.push(req.query.type); }
    sql += ` GROUP BY c.id HAVING product_count > 0 ORDER BY c.name ASC`;
    res.json(query(sql, params));
  } catch(e) { res.json([]); }
});

router.get('/all-categories', (req, res) => {
  try {
    res.json(query(`SELECT c.*, COUNT(p.id) as product_count 
      FROM categories c LEFT JOIN products p ON p.category_id=c.id AND p.is_available=1
      GROUP BY c.id ORDER BY c.name ASC`));
  } catch(e) { res.json([]); }
});

router.get('/:id', (req, res) => {
  try {
    const prods = query('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE p.id=?', [req.params.id]);
    if (!prods.length) return res.status(404).json({ error: 'Not found' });
    res.json(prods[0]);
  } catch(e) { res.json({ error: e.message }); }
});

router.post('/', adminMiddleware, (req, res) => {
  try {
    const { name, price, description, weight, stock, category_id, image, is_featured, is_available, type } = req.body;
    if (!name || !price) return res.json({ error: 'Name and price required' });
    run(`INSERT INTO products (name,price,description,weight,stock,category_id,image,is_featured,is_available,type) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [name, price, description||'', weight||'500g', stock||100, category_id||null, image||'', is_featured?1:0, is_available?1:1, type||'sweet']);
    const newProd = query('SELECT id FROM products ORDER BY id DESC LIMIT 1');
    // Auto-create variants
    if (newProd.length) {
      const pid = newProd[0].id;
      const base = parseFloat(price);
      run('INSERT INTO product_variants (product_id,weight,price,stock) VALUES (?,?,?,?)',[pid,'250g',Math.round(base*0.55),stock||100]);
      run('INSERT INTO product_variants (product_id,weight,price,stock) VALUES (?,?,?,?)',[pid,'500g',base,stock||100]);
      run('INSERT INTO product_variants (product_id,weight,price,stock) VALUES (?,?,?,?)',[pid,'1kg',Math.round(base*1.85),stock||100]);
    }
    res.json({ success: true, id: newProd[0]?.id });
  } catch(e) { res.json({ error: e.message }); }
});

router.put('/:id', adminMiddleware, (req, res) => {
  try {
    const { name, price, description, weight, stock, category_id, image, is_featured, is_available, type } = req.body;
    run(`UPDATE products SET name=?,price=?,description=?,weight=?,stock=?,category_id=?,image=?,is_featured=?,is_available=?,type=? WHERE id=?`,
      [name, price, description||'', weight||'500g', stock||100, category_id||null, image||'', is_featured?1:0, is_available?1:0, type||'sweet', req.params.id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

router.delete('/:id', adminMiddleware, (req, res) => {
  run('UPDATE products SET is_available=0 WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;
