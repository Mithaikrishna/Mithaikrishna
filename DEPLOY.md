# MithaiKrishna — Deployment Guide

## Stack
- Node.js + Express
- SQLite (file: mithaikrishna.db)
- Gmail SMTP for emails
- PWA ready

---

## 1. Server Requirements
- Ubuntu 20.04+ VPS (DigitalOcean / Hostinger / AWS Lightsail)
- Node.js 18+
- Nginx (reverse proxy)
- PM2 (process manager)
- 1GB RAM minimum (2GB recommended)

---

## 2. Install Dependencies on Server

```bash
# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 globally
sudo npm install -g pm2

# Install Nginx
sudo apt-get install -y nginx

# Install Certbot (SSL)
sudo apt-get install -y certbot python3-certbot-nginx
```

---

## 3. Upload Project

```bash
# On your local machine - zip and upload
scp mithaikrishna-fixed.zip user@YOUR_SERVER_IP:/var/www/

# On the server
cd /var/www
unzip mithaikrishna-fixed.zip
mv mithaikrishna-fixed mithaikrishna
cd mithaikrishna
npm install --production
```

---

## 4. Configure .env

Edit the `.env` file with your real values:

```bash
nano /var/www/mithaikrishna/.env
```

```env
PORT=3000
NODE_ENV=production
APP_URL=https://yourdomain.com        # ← YOUR DOMAIN
JWT_SECRET=GENERATE_RANDOM_64_CHARS   # ← python3 -c "import secrets; print(secrets.token_hex(32))"
GMAIL_USER=mithaikrishna.sales@gmail.com
GMAIL_PASS=your_gmail_app_password
```

Generate a secure JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## 5. Start with PM2

```bash
cd /var/www/mithaikrishna
pm2 start server.js --name mithaikrishna
pm2 save
pm2 startup   # Follow the printed command to enable on reboot
```

Useful PM2 commands:
```bash
pm2 logs mithaikrishna    # View logs
pm2 restart mithaikrishna # Restart app
pm2 stop mithaikrishna    # Stop app
pm2 status                # Check status
```

---

## 6. Nginx Config

```bash
sudo nano /etc/nginx/sites-available/mithaikrishna
```

Paste this config (replace yourdomain.com):

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # Max upload size (for product images)
    client_max_body_size 10M;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/mithaikrishna /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## 7. SSL Certificate (Free HTTPS)

```bash
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

Certbot will auto-configure Nginx for HTTPS and auto-renew every 90 days.

---

## 8. First Login — Change Admin Password

1. Go to `https://yourdomain.com/admin/login`
2. Login: `admin@mithaikrishna.com` / `admin123`
3. Go to Settings → Change password **immediately**

---

## 9. Gmail App Password Setup

1. Go to `myaccount.google.com`
2. Security → 2-Step Verification → App Passwords
3. Create app password for "MithaiKrishna"
4. Paste in `.env` as `GMAIL_PASS`

---

## 10. Database Backups

The database is a single file: `/var/www/mithaikrishna/mithaikrishna.db`

Set up daily backups:
```bash
# Add to crontab: crontab -e
0 2 * * * cp /var/www/mithaikrishna/mithaikrishna.db /var/backups/mithaikrishna-$(date +\%Y\%m\%d).db
# Keep last 30 days
0 3 * * * find /var/backups/ -name "mithaikrishna-*.db" -mtime +30 -delete
```

---

## 11. When Ready — Add Razorpay

1. Sign up at `razorpay.com` — get Key ID + Key Secret
2. Add to `.env`:
   ```
   RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxx
   RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
   ```
3. We'll integrate the payment flow

---

## Checklist Before Going Live

- [ ] Domain DNS pointing to server IP
- [ ] `.env` updated with real domain and JWT secret
- [ ] Admin password changed
- [ ] Gmail App Password working (test by placing a test order)
- [ ] SSL certificate installed
- [ ] Products added in admin panel
- [ ] At least one coupon created (e.g. WELCOME10)
- [ ] Test full order flow end-to-end
- [ ] Database backup cron set up
- [ ] PM2 startup configured (survives server reboot)

