const nodemailer = require('nodemailer');

const GMAIL_USER = 'mithaikrishna.sales@gmail.com';
const GMAIL_PASS = 'tfyltqtyohkgrmlb';

console.log('Testing email configuration...');
console.log('Gmail User:', GMAIL_USER);
console.log('Gmail Pass length:', GMAIL_PASS.length);

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  auth: { user: GMAIL_USER, pass: GMAIL_PASS },
  tls: { rejectUnauthorized: false }
});

transporter.verify((error, success) => {
  if (error) {
    console.log('❌ SMTP Connection FAILED:', error.message);
    console.log('\nPossible fixes:');
    console.log('1. App Password might be wrong — regenerate at myaccount.google.com/apppasswords');
    console.log('2. 2-Step Verification must be ON in Google account');
    console.log('3. Make sure you copied the 16-char password without spaces');
  } else {
    console.log('✅ SMTP Connected! Sending test email...');
    transporter.sendMail({
      from: `"MithaiKrishna Test" <${GMAIL_USER}>`,
      to: GMAIL_USER,
      subject: '✅ MithaiKrishna Email Test',
      html: '<h2>🪔 Email is working!</h2><p>Your MithaiKrishna email notifications are configured correctly.</p>'
    }, (err, info) => {
      if (err) {
        console.log('❌ Send failed:', err.message);
      } else {
        console.log('✅ Test email sent! Check your inbox at', GMAIL_USER);
        console.log('Message ID:', info.messageId);
      }
    });
  }
});
