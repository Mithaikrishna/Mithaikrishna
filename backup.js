// ── AUTOMATIC DATABASE BACKUP ──────────────────────────────────────────────
// Runs on a schedule (wired up in server.js). No manual steps needed once
// the server is running. Local backups always work. Google Drive upload is
// optional — only activates if the env vars below are set (see README notes
// at the bottom of this file for one-time setup).

const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'mithaikrishna.db');
const BACKUP_DIR = path.join(__dirname, 'backups');
const RETENTION_DAYS = 7; // backups older than this are auto-deleted, both locally and on Drive

const DRIVE_KEY_PATH = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH || '';
const DRIVE_FOLDER_ID = process.env.GOOGLE_DRIVE_FOLDER_ID || '';
const DRIVE_ENABLED = !!(DRIVE_KEY_PATH && DRIVE_FOLDER_ID && fs.existsSync(DRIVE_KEY_PATH));

function timestamp() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// ── LOCAL BACKUP + ROTATION ──────────────────────────────────────────────
function localBackup() {
  if (!fs.existsSync(DB_PATH)) {
    console.log('⚠️  Backup skipped — database file not found yet:', DB_PATH);
    return null;
  }
  ensureBackupDir();
  const filename = `mithaikrishna_${timestamp()}.db`;
  const destPath = path.join(BACKUP_DIR, filename);
  fs.copyFileSync(DB_PATH, destPath);
  console.log('✅ Local backup saved:', filename);

  // Delete local backups older than RETENTION_DAYS
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const files = fs.readdirSync(BACKUP_DIR).filter(f => f.startsWith('mithaikrishna_') && f.endsWith('.db'));
  let removed = 0;
  for (const f of files) {
    const fp = path.join(BACKUP_DIR, f);
    const stat = fs.statSync(fp);
    if (stat.mtimeMs < cutoff) { fs.unlinkSync(fp); removed++; }
  }
  if (removed) console.log(`🗑️  Removed ${removed} local backup(s) older than ${RETENTION_DAYS} days`);

  return destPath;
}

// ── GOOGLE DRIVE UPLOAD (optional) ───────────────────────────────────────
async function uploadToDrive(localFilePath) {
  if (!DRIVE_ENABLED) return;
  try {
    const { google } = require('googleapis');
    const auth = new google.auth.GoogleAuth({
      keyFile: DRIVE_KEY_PATH,
      scopes: ['https://www.googleapis.com/auth/drive.file'],
    });
    const drive = google.drive({ version: 'v3', auth });
    const filename = path.basename(localFilePath);

    await drive.files.create({
      requestBody: { name: filename, parents: [DRIVE_FOLDER_ID] },
      media: { mimeType: 'application/octet-stream', body: fs.createReadStream(localFilePath) },
    });
    console.log('☁️  Uploaded to Google Drive:', filename);

    // Rotate old backups on Drive too
    const cutoffIso = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const list = await drive.files.list({
      q: `'${DRIVE_FOLDER_ID}' in parents and name contains 'mithaikrishna_' and trashed = false`,
      fields: 'files(id, name, createdTime)',
      pageSize: 1000,
    });
    const old = (list.data.files || []).filter(f => f.createdTime < cutoffIso);
    for (const f of old) {
      await drive.files.delete({ fileId: f.id });
    }
    if (old.length) console.log(`🗑️  Removed ${old.length} Drive backup(s) older than ${RETENTION_DAYS} days`);
  } catch (e) {
    console.error('❌ Google Drive backup upload failed:', e.message);
  }
}

// ── MAIN ENTRY POINT ──────────────────────────────────────────────────────
async function runBackup() {
  try {
    const localFile = localBackup();
    if (localFile) await uploadToDrive(localFile);
  } catch (e) {
    console.error('❌ Backup run failed:', e.message);
  }
}

module.exports = { runBackup, DRIVE_ENABLED };

/*
── ONE-TIME GOOGLE DRIVE SETUP (optional, skip this and you still get local backups) ──

1. Go to https://console.cloud.google.com/ → create a new project (or use an existing one).
2. Enable the "Google Drive API" for that project (APIs & Services → Enable APIs).
3. Go to "Credentials" → Create Credentials → Service Account. Give it any name.
4. Open the new service account → Keys → Add Key → JSON. This downloads a .json file — save
   it somewhere safe on your server, e.g. /home/claude/mithaikrishna-drive-key.json
5. In Google Drive, create a folder (e.g. "MithaiKrishna Backups"). Open it, click Share,
   and share it with the service account's email address (looks like
   xxxx@yyyy.iam.gserviceaccount.com — found inside the JSON key file as "client_email").
   Give it "Editor" access.
6. Copy that folder's ID from its URL: drive.google.com/drive/folders/<THIS_PART>
7. In your .env file, add:
     GOOGLE_SERVICE_ACCOUNT_KEY_PATH=/full/path/to/the-key.json
     GOOGLE_DRIVE_FOLDER_ID=<folder id from step 6>
8. Restart the server. You'll see "☁️ Uploaded to Google Drive" in the logs on the next
   scheduled backup once this is configured — no code changes needed.
*/
