const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'mithaikrishna.db');
let db;

async function getDb() {
  if (db) return db;
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }
  initSchema();
  runMigrations();
  return db;
}

// ── CENTRALIZED MIGRATIONS ──────────────────────────────────────────────
// Critical ALTER TABLE statements live here, not scattered in route files,
// so they ALWAYS run on every startup no matter which routes get loaded.
// Each is wrapped so an "already exists" error is silently ignored.
function runMigrations() {
  const migrations = [
    "ALTER TABLE orders ADD COLUMN delivery_fee REAL DEFAULT 0",
    "ALTER TABLE delivery_zones ADD COLUMN delivery_fee REAL DEFAULT 0",
    "ALTER TABLE delivery_zones ADD COLUMN state TEXT DEFAULT 'Andhra Pradesh'",
    "ALTER TABLE banners ADD COLUMN image TEXT DEFAULT ''",
    "ALTER TABLE support_tickets ADD COLUMN messages TEXT DEFAULT '[]'",
    "ALTER TABLE categories ADD COLUMN photo TEXT DEFAULT ''",
  ];
  for (const sql of migrations) {
    try { db.run(sql); } catch(e) { /* column already exists — expected on repeat runs */ }
  }
  scheduleSave();
}

function saveDb() {
  if (db) {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }
}

// Debounced save — batches rapid writes (e.g. bulk inserts) into one disk write
let _saveTimer = null;
function scheduleSave() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => { saveDb(); _saveTimer = null; }, 300);
}

function run(sql, params = []) {
  try {
    db.run(sql, params);
    scheduleSave();
  } catch(e) {
    console.error('Run error:', e.message, '\nSQL:', sql);
    throw e; // surface the failure to the caller instead of silently pretending it succeeded
  }
  return db;
}

function initSchema() {
  // ── CORE TABLES ──
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, email TEXT, phone TEXT,
    password TEXT NOT NULL, address TEXT,
    role TEXT DEFAULT 'customer',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, description TEXT, image TEXT, photo TEXT DEFAULT ''
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, description TEXT, price REAL NOT NULL,
    category_id INTEGER, image TEXT, weight TEXT,
    stock INTEGER DEFAULT 100,
    is_featured INTEGER DEFAULT 0, is_available INTEGER DEFAULT 1,
    type TEXT DEFAULT 'sweet',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER, total_amount REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    delivery_address TEXT, phone TEXT,
    payment_method TEXT DEFAULT 'cod', notes TEXT,
    coupon_code TEXT DEFAULT '',
    discount_amount REAL DEFAULT 0,
    tracking_number TEXT DEFAULT '',
    courier TEXT DEFAULT '',
    shipping_method TEXT DEFAULT 'standard',
    delivery_fee REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER, product_id INTEGER,
    quantity INTEGER NOT NULL, price REAL NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, email TEXT, phone TEXT, message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS delivery_zones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pincode TEXT UNIQUE NOT NULL,
    area TEXT NOT NULL,
    city TEXT DEFAULT 'Visakhapatnam',
    state TEXT DEFAULT 'Andhra Pradesh',
    delivery_time TEXT DEFAULT '2-4 hours',
    min_order REAL DEFAULT 0,
    delivery_fee REAL DEFAULT 0,
    is_active INTEGER DEFAULT 1
  )`);

  // ── PRODUCT VARIANTS ──
  db.run(`CREATE TABLE IF NOT EXISTS product_variants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    weight TEXT NOT NULL, price REAL NOT NULL,
    stock INTEGER DEFAULT 100, is_available INTEGER DEFAULT 1
  )`);

  // ── ADMIN / CMS TABLES ──
  db.run(`CREATE TABLE IF NOT EXISTS banners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT, subtitle TEXT, badge TEXT,
    cta_text TEXT, cta_link TEXT,
    bg_color TEXT DEFAULT 'slide-1',
    emoji TEXT DEFAULT '🍬',
    image TEXT DEFAULT '',
    position INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS faqs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL, answer TEXT NOT NULL,
    category TEXT DEFAULT 'general',
    position INTEGER DEFAULT 0, is_active INTEGER DEFAULT 1
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    discount_type TEXT DEFAULT 'percent',
    discount_value REAL NOT NULL,
    min_order REAL DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS shipping_methods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, description TEXT,
    price REAL DEFAULT 0, min_days INTEGER DEFAULT 1,
    max_days INTEGER DEFAULT 3,
    is_active INTEGER DEFAULT 1,
    free_above REAL DEFAULT 0
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS staff (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, email TEXT UNIQUE, password TEXT,
    role TEXT DEFAULT 'staff',
    permissions TEXT DEFAULT '{}',
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS refunds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER, amount REAL, reason TEXT,
    status TEXT DEFAULT 'pending', notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS support_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER, name TEXT, email TEXT, phone TEXT,
    subject TEXT, message TEXT,
    status TEXT DEFAULT 'open', priority TEXT DEFAULT 'normal',
    reply TEXT, messages TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // ── CUSTOMER / MARKETING TABLES ──
  db.run(`CREATE TABLE IF NOT EXISTS customer_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, email TEXT, phone TEXT, address TEXT,
    source TEXT DEFAULT 'order',
    tags TEXT DEFAULT '', notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS saved_addresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    label TEXT DEFAULT 'Home',
    address TEXT NOT NULL, phone TEXT,
    is_default INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS whatsapp_otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL, otp TEXT NOT NULL,
    expires_at DATETIME NOT NULL, used INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // ── SAFE MIGRATIONS (add cols if missing) ──
  const safeAlter = (sql) => { try { db.run(sql); } catch(e) {} };
  safeAlter("ALTER TABLE products ADD COLUMN type TEXT DEFAULT 'sweet'");
  safeAlter("ALTER TABLE orders ADD COLUMN tracking_number TEXT DEFAULT ''");
  safeAlter("ALTER TABLE orders ADD COLUMN courier TEXT DEFAULT ''");
  safeAlter("ALTER TABLE orders ADD COLUMN shipping_method TEXT DEFAULT 'standard'");
  safeAlter("ALTER TABLE orders ADD COLUMN coupon_code TEXT DEFAULT ''");
  safeAlter("ALTER TABLE orders ADD COLUMN discount_amount REAL DEFAULT 0");
  safeAlter("ALTER TABLE users ADD COLUMN phone TEXT");
  safeAlter("ALTER TABLE users ADD COLUMN address TEXT");

  // Announcement bar & popup settings
  db.run(`CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Seed default settings if not exist
  const settingKeys = [
    ['announcement_enabled', '1'],
    ['announcement_text', 'FREE SHIPPING ABOVE ₹2000/- IN PAN INDIA 🚚'],
    ['announcement_bg', '#1a1512'],
    ['popup_enabled', '1'],
    ['popup_title', "Choose How You'd Like to Order"],
    ['popup_left_title', 'Delivery in Vizag'],
    ['popup_left_desc', 'Get fresh sweets delivered from our shop in Dwaraka Nagar, Visakhapatnam'],
    ['popup_left_btn', 'Order Now'],
    ['popup_left_link', '/shop'],
    ['popup_right_title', 'Worldwide Delivery'],
    ['popup_right_desc', 'Sending love across the world? Explore our menu and get sweets delivered to your city.'],
    ['popup_right_btn', 'Order Now'],
    ['popup_right_link', '/shop'],
    ['special_offer_enabled', '1'],
    ['special_offer_badge', '🎁 SPECIAL OFFER'],
    ['special_offer_title', 'Gift the Sweetness of Tradition'],
    ['special_offer_desc', 'Beautifully packed assorted sweet boxes starting at ₹499. Free delivery on orders above ₹999 in Visakhapatnam!'],
    ['special_offer_btn1', 'Order Gift Box →'],
    ['special_offer_btn1_link', '/shop'],
    ['special_offer_btn2', 'Bulk Orders'],
    ['special_offer_btn2_link', '/contact'],
    ['summary_daily_enabled', '1'],
    ['summary_weekly_enabled', '1'],
    ['summary_time', '08:00'],
    ['summary_recipient', ''],
    ['default_free_delivery_threshold', '2500'],
    ['default_delivery_fee', '99'],
  ];
  settingKeys.forEach(([key, value]) => {
    const exists = query('SELECT key FROM site_settings WHERE key=?', [key]);
    if (!exists.length) run('INSERT INTO site_settings (key, value) VALUES (?,?)', [key, value]);
  });

  // Force-update announcement_bg to dark color (distinct from red navbar)
  try {
    run("UPDATE site_settings SET value='#1a1512' WHERE key='announcement_bg'");
    // Add announcement_color if missing
    const hasColor = query("SELECT key FROM site_settings WHERE key='announcement_color'");
    if (!hasColor.length) run("INSERT INTO site_settings (key, value) VALUES ('announcement_color','#D4A843')");
  } catch(e) {}

  // Fix email unique constraint - allow empty emails (for WhatsApp users)
  try {
    db.run("UPDATE users SET email=NULL WHERE email=''");
  } catch(e) {}

  // ── SEED IF EMPTY ──
  const catCount = db.exec("SELECT COUNT(*) as c FROM categories")[0]?.values[0][0];
  if (!catCount) {
    seedData();
  } else {
    // Always ensure admin exists
    ensureAdmin();
    // Always ensure namkeen types are set
    db.run("UPDATE products SET type='namkeen' WHERE name IN ('Aloo Bhujia','Moong Dal Namkeen','Bombay Mix','Poha Chivda','Masala Peanuts','Plain Mathri','Masala Mathri','Rice Chakli','Kaju Namkeen','Mix Dry Fruit Namkeen','Plain Khakra','Methi Khakra','Besan Sev','Mixture','Mathri','Chivda','Moong Dal','Chakli','Khakhra','Peanut Chikki','Mix Namkeen','Masala Cashews')");
    db.run("UPDATE products SET type='sweet' WHERE (type IS NULL OR type='') AND name NOT IN ('Aloo Bhujia','Mixture','Sev','Bhujia','Chakli','Mathri','Chivda','Namkeen','Chikki','Khakra','Khakhra')");
    // Ensure featured namkeen
    db.run("UPDATE products SET is_featured=1 WHERE type='namkeen' AND name IN ('Aloo Bhujia','Mixture','Kaju Namkeen','Rice Chakli','Masala Peanuts')");
    ensureBanners();
    ensureFaqs();
    ensureShipping();
    ensureCoupons();
    ensureVariants();
    saveDb();
  }
}

function ensureAdmin() {
  const admin = db.exec("SELECT id FROM users WHERE role='admin' LIMIT 1");
  if (!admin[0]?.values?.length) {
    const crypto = require('crypto');
    const randomPass = crypto.randomBytes(10).toString('hex'); // 20-char random hex password
    const hash = bcrypt.hashSync(randomPass, 10);
    db.run("INSERT INTO users (name,email,phone,password,role) VALUES (?,?,?,?,?)",
      ['Admin','admin@mithaikrishna.com','9999999999',hash,'admin']);
    console.log('\n⚠️  ========================================');
    console.log('⚠️  ADMIN ACCOUNT CREATED FOR FIRST TIME');
    console.log('⚠️  Email:    admin@mithaikrishna.com');
    console.log('⚠️  Password: ' + randomPass);
    console.log('⚠️  SAVE THIS PASSWORD — it will not be shown again!');
    console.log('⚠️  ========================================\n');
    saveDb();
  }
}

function ensureBanners() {
  const cnt = db.exec("SELECT COUNT(*) as c FROM banners")[0]?.values[0][0];
  if (!cnt) {
    const banners = [
      ['Taste the Tradition of Pure Mithai','Handcrafted with pure ghee since 1950','✨ PURE GHEE · EST. 1950','Shop Sweets','/shop?type=sweet','slide-1','🍬',0],
      ['Premium Kaju Delights','Finest cashews, silver leaf finishing','⭐ PREMIUM COLLECTION','Shop Kaju','/shop?type=sweet','slide-2','💎',1],
      ['Crispy Namkeen Daily','Fresh Aloo Bhujia, Chakli and more','🥨 FRESHLY MADE DAILY','Shop Namkeen','/shop?type=namkeen','slide-3','🥨',2],
      ['Gift the Sweetness','Assorted boxes from ₹499','🎁 FESTIVAL SPECIAL','Order Gift Box','/shop','slide-4','🎁',3],
    ];
    banners.forEach(b => db.run(
      'INSERT INTO banners (title,subtitle,badge,cta_text,cta_link,bg_color,emoji,position) VALUES (?,?,?,?,?,?,?,?)', b
    ));
  }
}

function ensureFaqs() {
  const cnt = db.exec("SELECT COUNT(*) as c FROM faqs")[0]?.values[0][0];
  if (!cnt) {
    const faqs = [
      ['What is the shelf life of your sweets?','Kaju Katli & Barfi last 7-10 days, Ladoo 5-7 days, Halwa 3-5 days. Store in a cool dry place.','products',0],
      ['Do you use pure ghee?','Yes! 100% pure cow ghee in all sweets and namkeen. No dalda or vanaspati ever.','products',1],
      ['What are your delivery timings?','Same-day delivery in Visakhapatnam for orders placed before 12 PM.','delivery',2],
      ['Do you offer bulk/wedding orders?','Yes! Special pricing for bulk orders above 5kg. Call +91 90322 75566.','orders',3],
      ['How can I track my order?','Login to your account and visit My Orders. Email updates at every step.','orders',4],
      ['What is your refund policy?','Full refund or replacement for damaged/wrong products within 24 hours of delivery.','returns',5],
      ['Do you deliver outside Visakhapatnam?','Yes! PAN India delivery. Same day in Vizag, next day for major cities.','delivery',6],
      ['Can I customize gift boxes?','Yes! Call +91 90322 75566 for custom packaging and assortments.','orders',7],
    ];
    faqs.forEach(([q,a,cat,pos]) => db.run('INSERT INTO faqs (question,answer,category,position) VALUES (?,?,?,?)',[q,a,cat,pos]));
  }
}

function ensureShipping() {
  const cnt = db.exec("SELECT COUNT(*) as c FROM shipping_methods")[0]?.values[0][0];
  if (!cnt) {
    db.run("INSERT INTO shipping_methods (name,description,price,min_days,max_days,free_above) VALUES (?,?,?,?,?,?)",['Standard Delivery','Regular delivery via local courier',0,1,2,0]);
    db.run("INSERT INTO shipping_methods (name,description,price,min_days,max_days,free_above) VALUES (?,?,?,?,?,?)",['Express Delivery','Priority same-day delivery in Vizag',50,0,1,999]);
    db.run("INSERT INTO shipping_methods (name,description,price,min_days,max_days,free_above) VALUES (?,?,?,?,?,?)",['Pan India Courier','Delivery via Bluedart/Delhivery',100,2,5,1999]);
  }
}

function ensureCoupons() {
  const cnt = db.exec("SELECT COUNT(*) as c FROM coupons")[0]?.values[0][0];
  if (!cnt) {
    db.run("INSERT INTO coupons (code,discount_type,discount_value,min_order,description) VALUES (?,?,?,?,?)",['WELCOME10','percent',10,199,'10% off on first order']);
    db.run("INSERT INTO coupons (code,discount_type,discount_value,min_order,description) VALUES (?,?,?,?,?)",['MITHAI999','flat',50,999,'₹50 off on orders above ₹999']);
  }
}

function ensureVariants() {
  const prods = db.exec("SELECT id, price, stock FROM products WHERE is_available=1");
  if (!prods[0]?.values?.length) return;
  prods[0].values.forEach(([pid, price, stock]) => {
    const ex = db.exec(`SELECT id FROM product_variants WHERE product_id=${pid}`);
    if (!ex[0]?.values?.length) {
      const base = parseFloat(price) || 100;
      const st = parseInt(stock) || 100;
      db.run('INSERT INTO product_variants (product_id,weight,price,stock) VALUES (?,?,?,?)',[pid,'250g',Math.round(base*0.55),st]);
      db.run('INSERT INTO product_variants (product_id,weight,price,stock) VALUES (?,?,?,?)',[pid,'500g',base,st]);
      db.run('INSERT INTO product_variants (product_id,weight,price,stock) VALUES (?,?,?,?)',[pid,'1kg',Math.round(base*1.85),st]);
    }
  });
}

function seedData() {
  // Categories
  const cats = [
    ['Ladoo','Traditional round sweets','🟡'],
    ['Barfi','Milk-based fudge sweets','🟤'],
    ['Halwa','Soft cooked sweets','🟠'],
    ['Kaju Sweets','Cashew-based premium sweets','⭐'],
    ['Seasonal','Festival special sweets','🎉'],
    ['Namkeen','Crispy savory snacks','🥨'],
    ['Mathri & Chakli','Traditional fried snacks','🌀'],
  ];
  cats.forEach(([n,d,i]) => db.run("INSERT INTO categories (name,description,image) VALUES (?,?,?)",[n,d,i]));

  // Sweets
  const sweets = [
    ['Motichoor Ladoo','Tiny fried droplets of gram flour in sugar syrup',280,1,'500g',1],
    ['Besan Ladoo','Roasted gram flour ladoo with ghee and cardamom',240,1,'500g',0],
    ['Boondi Ladoo','Classic boondi ladoo made with pure ghee',220,1,'500g',1],
    ['Kaju Barfi','Premium cashew fudge with silver leaf',650,4,'250g',1],
    ['Coconut Barfi','Fresh coconut barfi with cardamom',300,2,'500g',0],
    ['Gajar Halwa','Winter special carrot halwa with dry fruits',320,3,'500g',1],
    ['Moong Dal Halwa','Rich moong dal halwa slow cooked in ghee',380,3,'500g',0],
    ['Kaju Katli','Thin diamond-shaped cashew sweets',700,4,'250g',1],
    ['Pista Barfi','Pistachio and milk fudge',580,4,'250g',0],
    ['Diwali Special Box','Assorted festival sweet box',999,5,'1kg',1],
    ['Mysore Pak','Melt-in-mouth gram flour sweet',280,2,'250g',0],
    ['Gulab Jamun','Soft milk solid dumplings in sugar syrup',180,1,'500g',1],
  ];
  sweets.forEach(([n,d,p,c,w,f]) => {
    db.run("INSERT INTO products (name,description,price,category_id,weight,is_featured,type) VALUES (?,?,?,?,?,?,'sweet')",[n,d,p,c,w,f]);
  });

  // Namkeen
  const namkeen = [
    ['Aloo Bhujia','Crispy potato bhujia with spices',130,6,'200g',1],
    ['Moong Dal Namkeen','Crunchy roasted moong dal',140,6,'250g',0],
    ['Bombay Mix','Classic spicy mixed namkeen',160,6,'300g',0],
    ['Poha Chivda','Light and crispy poha chivda',130,6,'250g',0],
    ['Masala Peanuts','Spicy roasted masala peanuts',100,6,'200g',1],
    ['Plain Mathri','Flaky crispy mathri with ajwain',180,7,'300g',0],
    ['Masala Mathri','Spicy masala mathri',190,7,'300g',0],
    ['Rice Chakli','Crispy spiral rice chakli',200,7,'250g',1],
    ['Kaju Namkeen','Roasted salted cashews',380,6,'250g',1],
    ['Mix Dry Fruit Namkeen','Assorted roasted dry fruits',450,6,'250g',0],
    ['Plain Khakra','Thin crispy wheat khakra',160,7,'200g',0],
    ['Methi Khakra','Fenugreek flavoured khakra',180,7,'200g',0],
  ];
  namkeen.forEach(([n,d,p,c,w,f]) => {
    db.run("INSERT INTO products (name,description,price,category_id,weight,is_featured,type) VALUES (?,?,?,?,?,?,'namkeen')",[n,d,p,c,w,f]);
  });

  // Admin user — use ensureAdmin() for consistent secure password generation
  ensureAdmin();

  // Delivery zones
  const zones = [
    ['530016','Dwaraka Nagar','1-2 hours'],['530002','Jagadamba','2-3 hours'],
    ['530003','Gajuwaka','2-3 hours'],['530007','Asilmetta','1-2 hours'],
    ['530017','MVP Colony','1-2 hours'],['530020','Seethammadhara','1-2 hours'],
    ['530023','Rushikonda','2-4 hours'],['530041','Madhurawada','2-4 hours'],
    ['530048','Kommadi','3-4 hours'],['500001','Hyderabad','Next Day'],
    ['500008','Banjara Hills','Next Day'],['500034','Secunderabad','Next Day'],
    ['110001','Delhi','2-3 Days'],['400001','Mumbai','2-3 Days'],
    ['560001','Bengaluru','1-2 Days'],['600001','Chennai','1-2 Days'],
  ];
  zones.forEach(([pin,area,time]) => {
    try { db.run("INSERT INTO delivery_zones (pincode,area,delivery_time) VALUES (?,?,?)",[pin,area,time]); } catch(e){}
  });

  ensureBanners();
  ensureFaqs();
  ensureShipping();
  ensureCoupons();
  ensureVariants();
  saveDb();
  console.log('✅ Database seeded successfully!');
}

function query(sql, params = []) {
  try {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  } catch(e) {
    console.error('Query error:', e.message, '\nSQL:', sql);
    return [];
  }
}

module.exports = { getDb, saveDb, query, run };

// ── SAVE ON PROCESS EXIT (prevents data loss on crash/restart) ──
function emergencySave() {
  try { saveDb(); console.log('✅ DB saved on exit'); } catch(e) { console.error('❌ DB save failed:', e.message); }
}
process.on('exit',            emergencySave);
process.on('SIGINT',          () => { emergencySave(); process.exit(0); });
process.on('SIGTERM',         () => { emergencySave(); process.exit(0); });
process.on('uncaughtException', (e) => { console.error('Uncaught:', e); emergencySave(); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error('Unhandled rejection:', e); emergencySave(); });
