const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { query, run } = require('../database');
const { SECRET } = require('../middleware/auth');

// Create OTP table
try { run(`CREATE TABLE IF NOT EXISTS whatsapp_otps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL, otp TEXT NOT NULL,
  expires_at DATETIME NOT NULL, used INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`); } catch(e) {}

// Generate OTP
function generateOTP() { return Math.floor(100000 + Math.random() * 900000).toString(); }

// Send OTP via WhatsApp (wa.me link for now — can integrate Twilio/WATI later)
router.post('/send-otp', async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.json({ error: 'Phone number required' });
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) return res.json({ error: 'Invalid phone number' });
    const fullPhone = cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone;

    const otp = generateOTP();
    const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 min

    // Delete old OTPs for this phone
    run('DELETE FROM whatsapp_otps WHERE phone=?', [fullPhone]);
    run('INSERT INTO whatsapp_otps (phone,otp,expires_at) VALUES (?,?,?)', [fullPhone, otp, expires]);

    // Create or get user
    let users = query('SELECT * FROM users WHERE phone=? OR phone=?', [cleanPhone, fullPhone]);
    if (!users.length) {
      run('INSERT INTO users (name,email,phone,password,role) VALUES (?,?,?,?,?)',
        ['WhatsApp User', '', fullPhone, '', 'customer']);
    }

    // WhatsApp message link
    const message = `Your MithaiKrishna login OTP is: *${otp}*\n\nValid for 10 minutes. Do not share with anyone.`;
    const waLink = `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;

    console.log(`OTP for ${fullPhone}: ${otp}`); // Dev log

    res.json({
      success: true,
      message: 'OTP generated! Click the WhatsApp button to receive it.',
      waLink,
      // In production: send via Twilio/WATI API instead
      dev_otp: process.env.NODE_ENV === 'development' ? otp : undefined
    });
  } catch(e) {
    console.error(e);
    res.json({ error: e.message });
  }
});

// Verify OTP
router.post('/verify-otp', (req, res) => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) return res.json({ error: 'Phone and OTP required' });
    const cleanPhone = phone.replace(/\D/g, '');
    const fullPhone = cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone;

    const otps = query('SELECT * FROM whatsapp_otps WHERE phone=? AND otp=? AND used=0', [fullPhone, otp]);
    if (!otps.length) return res.json({ error: 'Invalid OTP. Please try again.' });

    const record = otps[0];
    if (new Date(record.expires_at) < new Date()) {
      run('DELETE FROM whatsapp_otps WHERE id=?', [record.id]);
      return res.json({ error: 'OTP expired. Please request a new one.' });
    }

    // Mark as used
    run('UPDATE whatsapp_otps SET used=1 WHERE id=?', [record.id]);

    // Get or create user
    let users = query('SELECT * FROM users WHERE phone=? OR phone=?', [cleanPhone, fullPhone]);
    let user = users[0];
    if (!user) {
      run('INSERT INTO users (name,email,phone,password,role) VALUES (?,?,?,?,?)',
        ['Customer', '', fullPhone, '', 'customer']);
      users = query('SELECT * FROM users WHERE phone=?', [fullPhone]);
      user = users[0];
    }

    // Update phone to full format
    run('UPDATE users SET phone=? WHERE id=?', [fullPhone, user.id]);

    const token = jwt.sign(
      { id: user.id, email: user.email || '', name: user.name, role: user.role, phone: fullPhone },
      SECRET, { expiresIn: '30d' }
    );

    res.json({
      success: true,
      token,
      user: { id: user.id, name: user.name, email: user.email, phone: fullPhone, role: user.role }
    });
  } catch(e) {
    res.json({ error: e.message });
  }
});

module.exports = router;
