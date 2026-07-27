const express = require('express');
const router = express.Router();
const { query, run } = require('../database');
const { adminMiddleware } = require('../middleware/auth');

// Fix schema on load
try { run('ALTER TABLE delivery_zones ADD COLUMN state TEXT DEFAULT "Andhra Pradesh"'); } catch(e) {}

router.get('/check/:pincode', (req, res) => {
  try {
    const cols = query('PRAGMA table_info(delivery_zones)').map(c => c.name);
    const areaCol = cols.includes('area') ? 'area' : 'area_name';
    const timeCol = cols.includes('delivery_time') ? 'delivery_time' : 'delivery_charge';
    const zone = query(`SELECT *, ${areaCol} as area, ${timeCol} as delivery_time FROM delivery_zones WHERE pincode = ? AND is_active = 1`, [req.params.pincode]);
    if (!zone.length) return res.json({ available: false, message: 'Sorry, we do not deliver to this pincode yet. We are expanding!' });
    res.json({ available: true, zone: zone[0] });
  } catch(e) {
    res.json({ available: false, message: 'Unable to check. Please call us: 9032275566' });
  }
});

router.get('/zones', (req, res) => {
  try {
    const cols = query('PRAGMA table_info(delivery_zones)').map(c => c.name);
    const areaCol = cols.includes('area') ? 'area' : 'area_name';
    const timeCol = cols.includes('delivery_time') ? 'delivery_time' : 'delivery_charge';
    const zones = query(`SELECT *, ${areaCol} as area, ${timeCol} as delivery_time FROM delivery_zones WHERE is_active=1 ORDER BY state, ${areaCol} ASC`);
    res.json(zones);
  } catch(e) {
    res.json([]);
  }
});

router.post('/zones', adminMiddleware, (req, res) => {
  try {
    const { pincode, area, delivery_time, min_order, state } = req.body;
    if (!pincode || !area) return res.json({ error: 'Pincode and area required' });
    const cols = query('PRAGMA table_info(delivery_zones)').map(c => c.name);
    const areaCol = cols.includes('area') ? 'area' : 'area_name';
    const timeCol = cols.includes('delivery_time') ? 'delivery_time' : 'delivery_charge';
    run(`INSERT OR REPLACE INTO delivery_zones (pincode,${areaCol},${timeCol},min_order,state) VALUES (?,?,?,?,?)`,
      [pincode, area, delivery_time||'3-4 hours', min_order||0, state||'Andhra Pradesh']);
    res.json({ success: true });
  } catch(e) {
    res.json({ error: e.message });
  }
});

router.put('/zones/:id', adminMiddleware, (req, res) => {
  try {
    const { area, delivery_time, min_order, is_active, state } = req.body;
    const cols = query('PRAGMA table_info(delivery_zones)').map(c => c.name);
    const areaCol = cols.includes('area') ? 'area' : 'area_name';
    const timeCol = cols.includes('delivery_time') ? 'delivery_time' : 'delivery_charge';
    run(`UPDATE delivery_zones SET ${areaCol}=?,${timeCol}=?,min_order=?,is_active=?,state=? WHERE id=?`,
      [area, delivery_time, min_order||0, is_active?1:0, state||'Andhra Pradesh', req.params.id]);
    res.json({ success: true });
  } catch(e) {
    res.json({ error: e.message });
  }
});

router.delete('/zones/:id', adminMiddleware, (req, res) => {
  run('UPDATE delivery_zones SET is_active=0 WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;
