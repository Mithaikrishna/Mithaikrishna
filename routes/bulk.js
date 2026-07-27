const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const XLSX = require('xlsx');
const { query, run } = require('../database');
const { adminMiddleware } = require('../middleware/auth');

// ── BULK IMAGE UPLOAD ──
// Memory storage — sharp compresses each file before it ever touches disk,
// same pattern as the single product-image upload route.
const bulkImgUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // accept originals up to 20MB — sharp compresses them down
  fileFilter: (req, file, cb) => {
    if (/jpeg|jpg|png|webp|gif/i.test(path.extname(file.originalname))) cb(null, true);
    else cb(new Error('Images only'));
  }
});

const PRODUCTS_IMG_DIR = path.join(__dirname, '../public/images/products');
if (!fs.existsSync(PRODUCTS_IMG_DIR)) fs.mkdirSync(PRODUCTS_IMG_DIR, { recursive: true });

// Upload multiple images + auto-match to products
router.post('/images', adminMiddleware, (req, res) => {
  bulkImgUpload.array('images', 50)(req, res, async (err) => {
    if (err) {
      // Multer errors (file too large, wrong type, etc.) land here instead of crashing silently
      return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'One or more images exceed the 20MB limit' : err.message });
    }
    try {
      const results = [];
      const products = query('SELECT id, name FROM products WHERE is_available=1');

      for (const file of req.files) {
        const baseName = path.basename(file.originalname, path.extname(file.originalname))
          .toLowerCase().replace(/[-_\s]+/g, ' ').trim();

        // Compress + resize + convert to WebP, same as single-image upload
        const filename = 'product_' + Date.now() + '_' + Math.round(Math.random()*1e6) + '.webp';
        const outputPath = path.join(PRODUCTS_IMG_DIR, filename);
        const info = await sharp(file.buffer)
          .resize(800, 800, { fit: 'cover', position: 'centre', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toFile(outputPath);
        const imageUrl = '/images/products/' + filename;
        console.log(`📸 [bulk] ${file.originalname}: ${Math.round(file.size/1024)}KB → ${Math.round(info.size/1024)}KB`);

        // Try to match product by name similarity
        let bestMatch = null;
        let bestScore = 0;

        for (const product of products) {
          const pName = product.name.toLowerCase().trim();
          // Exact match
          if (pName === baseName) { bestMatch = product; bestScore = 100; break; }
          // Contains match
          if (pName.includes(baseName) || baseName.includes(pName)) {
            const score = Math.min(pName.length, baseName.length) / Math.max(pName.length, baseName.length) * 90;
            if (score > bestScore) { bestMatch = product; bestScore = score; }
          }
          // Word match
          const pWords = pName.split(' ');
          const bWords = baseName.split(' ');
          const common = pWords.filter(w => bWords.includes(w) && w.length > 2).length;
          if (common > 0) {
            const score = (common / Math.max(pWords.length, bWords.length)) * 80;
            if (score > bestScore) { bestMatch = product; bestScore = score; }
          }
        }

        if (bestMatch && bestScore >= 70) {
          run('UPDATE products SET image=? WHERE id=?', [imageUrl, bestMatch.id]);
          results.push({ file: file.originalname, matched: bestMatch.name, score: Math.round(bestScore), status: 'matched' });
        } else {
          results.push({ file: file.originalname, matched: bestMatch ? bestMatch.name : null, score: Math.round(bestScore), status: 'unmatched', imageUrl });
        }
      }

      res.json({ success: true, results, total: req.files.length, matched: results.filter(r=>r.status==='matched').length });
    } catch(e) {
      console.error('Bulk image upload error:', e);
      res.status(500).json({ error: e.message });
    }
  });
});

// Manually assign unmatched image to a product
router.post('/assign-image', adminMiddleware, (req, res) => {
  try {
    const { product_id, image_url } = req.body;
    run('UPDATE products SET image=? WHERE id=?', [image_url, product_id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

// Set image by URL (no upload needed)
router.post('/image-url', adminMiddleware, (req, res) => {
  try {
    const { product_id, url } = req.body;
    if (!product_id || !url) return res.json({ error: 'product_id and url required' });
    run('UPDATE products SET image=? WHERE id=?', [url, product_id]);
    res.json({ success: true });
  } catch(e) { res.json({ error: e.message }); }
});

// ── BULK CSV/EXCEL IMPORT ──
const csvStorage = multer.memoryStorage();
const csvUpload = multer({ storage: csvStorage, limits: { fileSize: 10*1024*1024 } });

router.post('/import', adminMiddleware, csvUpload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.json({ error: 'No file uploaded' });

    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

    if (!rows.length) return res.json({ error: 'No data found in file' });

    const results = [];
    const categories = query('SELECT * FROM categories');

    for (const row of rows) {
      try {
        // Flexible column names
        const name = row['Name'] || row['name'] || row['Product Name'] || row['product_name'] || '';
        const price = parseFloat(row['Price'] || row['price'] || row['Price (₹)'] || 0);
        const description = row['Description'] || row['description'] || '';
        const weight = row['Weight'] || row['weight'] || '500g';
        const stock = parseInt(row['Stock'] || row['stock'] || 100);
        const type = (row['Type'] || row['type'] || 'sweet').toLowerCase();
        const categoryName = row['Category'] || row['category'] || '';
        const imageUrl = row['Image URL'] || row['image_url'] || row['Image'] || '';
        const featured = row['Featured'] === 'Yes' || row['featured'] === '1' ? 1 : 0;

        if (!name || !price) {
          results.push({ name: name||'(no name)', status: 'skipped', reason: 'Name and price required' });
          continue;
        }

        // Find category
        let categoryId = null;
        if (categoryName) {
          const cat = categories.find(c => c.name.toLowerCase() === categoryName.toLowerCase());
          if (cat) categoryId = cat.id;
          else {
            // Create category if doesn't exist
            run('INSERT OR IGNORE INTO categories (name, image) VALUES (?,?)', [categoryName, type==='namkeen'?'🥨':'🍬']);
            const newCat = query('SELECT id FROM categories WHERE name=?', [categoryName]);
            if (newCat.length) categoryId = newCat[0].id;
          }
        }

        // Check if product already exists
        const existing = query('SELECT id FROM products WHERE name=?', [name]);
        if (existing.length) {
          // Update existing
          run('UPDATE products SET price=?,description=?,weight=?,stock=?,category_id=?,type=?,is_featured=?,image=COALESCE(NULLIF(?,""),image) WHERE id=?',
            [price, description, weight, stock, categoryId, type, featured, imageUrl, existing[0].id]);
          results.push({ name, status: 'updated', id: existing[0].id });
        } else {
          // Insert new
          run('INSERT INTO products (name,price,description,weight,stock,category_id,type,is_featured,is_available,image) VALUES (?,?,?,?,?,?,?,?,1,?)',
            [name, price, description, weight, stock, categoryId, type, featured, imageUrl||'']);
          const newProd = query('SELECT id FROM products WHERE name=? ORDER BY id DESC LIMIT 1', [name]);
          results.push({ name, status: 'created', id: newProd[0]?.id });
        }

        // Create variants if price given
        if (price) {
          const existing_variants = query('SELECT id FROM product_variants WHERE product_id=?', [results[results.length-1].id||0]);
          if (!existing_variants.length && results[results.length-1].id) {
            const pid = results[results.length-1].id;
            run('INSERT OR IGNORE INTO product_variants (product_id,weight,price,stock) VALUES (?,?,?,?)', [pid,'250g',Math.round(price*0.55),stock]);
            run('INSERT OR IGNORE INTO product_variants (product_id,weight,price,stock) VALUES (?,?,?,?)', [pid,'500g',price,stock]);
            run('INSERT OR IGNORE INTO product_variants (product_id,weight,price,stock) VALUES (?,?,?,?)', [pid,'1kg',Math.round(price*1.85),stock]);
          }
        }
      } catch(rowErr) {
        results.push({ name: row['Name']||'unknown', status: 'error', reason: rowErr.message });
      }
    }

    res.json({
      success: true,
      total: rows.length,
      created: results.filter(r=>r.status==='created').length,
      updated: results.filter(r=>r.status==='updated').length,
      skipped: results.filter(r=>r.status==='skipped').length,
      errors: results.filter(r=>r.status==='error').length,
      results
    });
  } catch(e) {
    console.error('Import error:', e);
    res.json({ error: e.message });
  }
});

// Download sample CSV template
router.get('/template', adminMiddleware, (req, res) => {
  const wb = XLSX.utils.book_new();
  const data = [
    { 'Name': 'Kaju Katli', 'Price (₹)': 700, 'Category': 'Kaju Sweets', 'Weight': '250g', 'Stock': 100, 'Type': 'sweet', 'Featured': 'Yes', 'Description': 'Thin diamond-shaped cashew sweets', 'Image URL': '' },
    { 'Name': 'Motichoor Ladoo', 'Price (₹)': 280, 'Category': 'Ladoo', 'Weight': '500g', 'Stock': 100, 'Type': 'sweet', 'Featured': 'Yes', 'Description': 'Tiny fried droplets of gram flour in sugar syrup', 'Image URL': '' },
    { 'Name': 'Aloo Bhujia', 'Price (₹)': 130, 'Category': 'Namkeen', 'Weight': '200g', 'Stock': 100, 'Type': 'namkeen', 'Featured': 'No', 'Description': 'Classic thin potato sev', 'Image URL': '' },
  ];
  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = [20,12,15,10,8,8,10,35,30].map(w=>({wch:w}));
  XLSX.utils.book_append_sheet(wb, ws, 'Products');

  // Instructions sheet
  const instructions = [
    { 'Column': 'Name', 'Required': 'YES', 'Description': 'Product name (must be unique)' },
    { 'Column': 'Price (₹)', 'Required': 'YES', 'Description': 'Base price in rupees (500g price)' },
    { 'Column': 'Category', 'Required': 'NO', 'Description': 'Category name (auto-created if new)' },
    { 'Column': 'Weight', 'Required': 'NO', 'Description': 'Default weight e.g. 500g' },
    { 'Column': 'Stock', 'Required': 'NO', 'Description': 'Stock quantity (default: 100)' },
    { 'Column': 'Type', 'Required': 'NO', 'Description': 'sweet or namkeen (default: sweet)' },
    { 'Column': 'Featured', 'Required': 'NO', 'Description': 'Yes or No' },
    { 'Column': 'Description', 'Required': 'NO', 'Description': 'Product description' },
    { 'Column': 'Image URL', 'Required': 'NO', 'Description': 'Full URL to product image' },
  ];
  const ws2 = XLSX.utils.json_to_sheet(instructions);
  ws2['!cols'] = [15,10,50].map(w=>({wch:w}));
  XLSX.utils.book_append_sheet(wb, ws2, 'Instructions');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename="MithaiKrishna_Products_Template.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

module.exports = router;
