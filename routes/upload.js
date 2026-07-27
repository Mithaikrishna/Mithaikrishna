const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const sharp    = require('sharp');
const { adminMiddleware } = require('../middleware/auth');
const { run } = require('../database');

const UPLOAD_DIR = path.join(__dirname, '../public/images/products');

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Use memory storage — sharp processes before saving to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // accept up to 20MB — sharp will compress it down
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp|gif/;
    if (allowed.test(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('Only image files allowed (jpg, png, webp)'));
  }
});

router.post('/product-image/:id', adminMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.json({ error: 'No file uploaded' });

    const filename  = 'product_' + Date.now() + '.webp';
    const outputPath = path.join(UPLOAD_DIR, filename);

    // Auto compress + resize with sharp
    const info = await sharp(req.file.buffer)
      .resize(800, 800, {
        fit: 'cover',           // crop to square like product cards
        position: 'centre',
        withoutEnlargement: true // don't upscale small images
      })
      .webp({ quality: 82 })    // convert to WebP — 60-80% smaller than JPG
      .toFile(outputPath);

    const originalKB  = Math.round(req.file.size / 1024);
    const compressedKB = Math.round(info.size / 1024);
    console.log(`📸 Image compressed: ${originalKB}KB → ${compressedKB}KB (${Math.round((1 - info.size/req.file.size)*100)}% saved)`);

    const imageUrl = '/images/products/' + filename;
    run('UPDATE products SET image = ? WHERE id = ?', [imageUrl, req.params.id]);

    res.json({
      success: true,
      imageUrl,
      originalSize: originalKB + 'KB',
      compressedSize: compressedKB + 'KB',
      savedPercent: Math.round((1 - info.size / req.file.size) * 100) + '%'
    });

  } catch(e) {
    console.error('Image upload error:', e.message);
    res.json({ error: 'Image processing failed: ' + e.message });
  }
});

// Generic product photo upload — no product ID required, just returns the URL.
// Used by the Add/Edit Product form so photos work before a product is even saved.
router.post('/product-photo', adminMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.json({ error: 'No file uploaded' });

    const filename = 'product_' + Date.now() + '.webp';
    const outputPath = path.join(UPLOAD_DIR, filename);

    const info = await sharp(req.file.buffer)
      .resize(800, 800, { fit: 'cover', position: 'centre', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(outputPath);

    const originalKB = Math.round(req.file.size / 1024);
    const compressedKB = Math.round(info.size / 1024);
    console.log(`📸 Product photo compressed: ${originalKB}KB → ${compressedKB}KB`);

    res.json({ success: true, imageUrl: '/images/products/' + filename });
  } catch(e) {
    console.error('Product photo upload error:', e.message);
    res.json({ error: 'Image processing failed: ' + e.message });
  }
});

// Bulk image upload — multiple products at once
router.post('/bulk-images', adminMiddleware, upload.array('images', 30), async (req, res) => {
  try {
    if (!req.files || !req.files.length) return res.json({ error: 'No files uploaded' });
    const results = [];
    for (const file of req.files) {
      try {
        const filename = 'product_' + Date.now() + '_' + Math.random().toString(36).slice(2,6) + '.webp';
        const outputPath = path.join(UPLOAD_DIR, filename);
        await sharp(file.buffer).resize(800, 800, { fit:'cover', withoutEnlargement:true }).webp({ quality:82 }).toFile(outputPath);
        results.push({ originalName: file.originalname, url: '/images/products/' + filename, success: true });
      } catch(e) {
        results.push({ originalName: file.originalname, error: e.message, success: false });
      }
    }
    res.json({ success: true, results });
  } catch(e) {
    res.json({ error: e.message });
  }
});

// ── HOMEPAGE BANNER IMAGE UPLOAD ──
const BANNER_DIR = path.join(__dirname, '../public/images/banners');
if (!fs.existsSync(BANNER_DIR)) fs.mkdirSync(BANNER_DIR, { recursive: true });

const CATEGORY_DIR = path.join(__dirname, '../public/images/categories');
if (!fs.existsSync(CATEGORY_DIR)) fs.mkdirSync(CATEGORY_DIR, { recursive: true });

router.post('/category-image', adminMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.json({ error: 'No file uploaded' });

    const filename = 'category_' + Date.now() + '.webp';
    const outputPath = path.join(CATEGORY_DIR, filename);

    // Square-ish crop, good for category tile/thumbnail display
    const info = await sharp(req.file.buffer)
      .resize(600, 600, { fit: 'cover', position: 'centre', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toFile(outputPath);

    const originalKB = Math.round(req.file.size / 1024);
    const compressedKB = Math.round(info.size / 1024);
    console.log(`🖼️  Category image compressed: ${originalKB}KB → ${compressedKB}KB`);

    res.json({ success: true, imageUrl: '/images/categories/' + filename });
  } catch(e) {
    console.error('Category image upload error:', e.message);
    res.json({ error: 'Image processing failed: ' + e.message });
  }
});

router.post('/banner-image', adminMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.json({ error: 'No file uploaded' });

    const filename = 'banner_' + Date.now() + '.webp';
    const outputPath = path.join(BANNER_DIR, filename);

    // Wide hero-banner crop — much wider than tall, fits the slider aspect ratio
    const info = await sharp(req.file.buffer)
      .resize(1920, 800, { fit: 'cover', position: 'centre', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toFile(outputPath);

    const originalKB = Math.round(req.file.size / 1024);
    const compressedKB = Math.round(info.size / 1024);
    console.log(`🖼️  Banner image compressed: ${originalKB}KB → ${compressedKB}KB`);

    res.json({ success: true, imageUrl: '/images/banners/' + filename });
  } catch(e) {
    console.error('Banner image upload error:', e.message);
    res.json({ error: 'Image processing failed: ' + e.message });
  }
});

module.exports = router;
