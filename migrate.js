const { getDb, run, query } = require('./database');

getDb().then(() => {
  console.log('Running migrations...');

  // 1. Add type column to products
  try {
    run('ALTER TABLE products ADD COLUMN type TEXT DEFAULT "sweet"');
    console.log('✅ Added type column to products');
  } catch(e) {
    console.log('ℹ️  type column already exists');
  }

  // 2. Add delivery_zones table
  try {
    run(`CREATE TABLE IF NOT EXISTS delivery_zones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pincode TEXT UNIQUE NOT NULL,
      area TEXT NOT NULL,
      city TEXT DEFAULT 'Hyderabad',
      delivery_time TEXT DEFAULT '2-4 hours',
      min_order REAL DEFAULT 0,
      is_active INTEGER DEFAULT 1
    )`);
    console.log('✅ Created delivery_zones table');
  } catch(e) {
    console.log('ℹ️  delivery_zones table already exists');
  }

  // 3. Set all existing products as sweet type
  run('UPDATE products SET type = "sweet" WHERE type IS NULL OR type = ""');
  console.log('✅ Updated existing products to type=sweet');

  // 4. Add Namkeen category if not exists
  const namkeenCat = query('SELECT id FROM categories WHERE name = ?', ['Namkeen']);
  let namkeenId;
  if (!namkeenCat.length) {
    run('INSERT INTO categories (name, description, image) VALUES (?,?,?)', ['Namkeen', 'Savory snacks and namkeen', '🥨']);
    namkeenId = query('SELECT id FROM categories WHERE name = ?', ['Namkeen'])[0].id;
    console.log('✅ Added Namkeen category');
  } else {
    namkeenId = namkeenCat[0].id;
    console.log('ℹ️  Namkeen category already exists');
  }

  // 5. Add namkeen products if not exists
  const namkeens = [
    ['Besan Sev','Crispy gram flour sev with light spices',120,'200g',0],
    ['Aloo Bhujia','Classic thin potato sev — a timeless favourite',130,'200g',1],
    ['Mixture','Spicy crunchy mixture with peanuts, sev and poha',150,'250g',1],
    ['Mathri','Flaky deep-fried crackers with ajwain and black pepper',180,'250g',0],
    ['Chivda','Light roasted poha chivda with dry fruits',160,'250g',0],
    ['Kaju Namkeen','Salted roasted cashews — premium quality',350,'250g',1],
    ['Moong Dal','Crispy fried moong dal with turmeric and spices',140,'200g',0],
    ['Chakli','Traditional rice flour chakli with sesame seeds',200,'250g',1],
    ['Khakhra','Thin crispy wheat khakhra — Gujarati style',170,'200g',0],
    ['Peanut Chikki','Crunchy peanut brittle with jaggery',110,'200g',0],
  ];
  namkeens.forEach(([name, desc, price, weight, featured]) => {
    const ex = query('SELECT id FROM products WHERE name = ?', [name]);
    if (!ex.length) {
      run('INSERT INTO products (name, description, price, category_id, weight, is_featured, type) VALUES (?,?,?,?,?,?,?)',
        [name, desc, price, namkeenId, weight, featured, 'namkeen']);
      console.log('✅ Added namkeen product:', name);
    }
  });

  // 6. Set namkeen products type
  run('UPDATE products SET type = "namkeen" WHERE category_id = ?', [namkeenId]);
  console.log('✅ Set namkeen products type');

  // 7. Seed delivery zones
  const zones = [
    ['500034','Banjara Hills','2-3 hours',0],
    ['500033','Jubilee Hills','2-3 hours',0],
    ['500016','Begumpet','3-4 hours',0],
    ['500003','Secunderabad','3-4 hours',199],
    ['500028','Ameerpet','2-3 hours',0],
    ['500029','SR Nagar','3-4 hours',0],
    ['500072','Gachibowli','3-4 hours',199],
    ['500081','Madhapur','3-4 hours',199],
    ['500082','Kondapur','4-5 hours',299],
    ['500019','Kukatpally','4-5 hours',299],
    ['500018','KPHB','4-5 hours',299],
    ['500038','LB Nagar','5-6 hours',399],
    ['500060','Dilsukhnagar','4-5 hours',299],
    ['500001','Charminar','3-4 hours',199],
    ['500002','Abids','3-4 hours',199],
    ['500004','Himayatnagar','3-4 hours',0],
    ['500007','Nampally','3-4 hours',199],
    ['500008','Kachiguda','3-4 hours',199],
    ['500044','Uppal','5-6 hours',399],
    ['500013','Musheerabad','4-5 hours',299],
  ];
  zones.forEach(([pin, area, time, min]) => {
    try {
      run('INSERT OR IGNORE INTO delivery_zones (pincode,area,delivery_time,min_order) VALUES (?,?,?,?)',
        [pin, area, time, min]);
    } catch(e) {}
  });
  console.log('✅ Delivery zones seeded');

  console.log('\n🎉 Migration complete! Now run: node server.js');
  process.exit(0);
}).catch(e => {
  console.error('Migration failed:', e);
  process.exit(1);
});
