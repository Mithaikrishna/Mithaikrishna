const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { adminMiddleware, superAdminMiddleware } = require('../middleware/auth');
const { runBackup, DRIVE_ENABLED } = require('../backup');

const BACKUP_DIR = path.join(__dirname, '..', 'backups');
const SAFE_NAME = /^mithaikrishna_[\w-]+\.db$/; // guards against path traversal on download

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

// List all local backups, most recent first
router.get('/', superAdminMiddleware, (req, res) => {
  try {
    if (!fs.existsSync(BACKUP_DIR)) return res.json({ driveEnabled: DRIVE_ENABLED, backups: [] });
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => SAFE_NAME.test(f))
      .map(f => {
        const stat = fs.statSync(path.join(BACKUP_DIR, f));
        return { filename: f, size: stat.size, sizeLabel: formatSize(stat.size), createdAt: stat.mtime };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ driveEnabled: DRIVE_ENABLED, backups: files });
  } catch (e) {
    res.json({ driveEnabled: DRIVE_ENABLED, backups: [], error: e.message });
  }
});

// Download a specific backup file
router.get('/download/:filename', superAdminMiddleware, (req, res) => {
  const filename = req.params.filename;
  if (!SAFE_NAME.test(filename)) return res.status(400).json({ error: 'Invalid filename' });
  const filePath = path.join(BACKUP_DIR, filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Backup not found' });
  res.download(filePath, filename);
});

// Trigger a backup right now, outside the schedule
router.post('/run', superAdminMiddleware, async (req, res) => {
  try {
    await runBackup();
    res.json({ success: true });
  } catch (e) {
    res.json({ error: e.message });
  }
});

module.exports = router;
