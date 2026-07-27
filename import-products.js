/**
 * MithaiKrishna — Product Import Script
 * Run: node import-products.js
 * Clears all products and imports 107 products from Excel data
 */

require('dotenv').config();
const { getDb, query, run } = require('./database');

getDb().then(() => {
  console.log('🪔 Starting MithaiKrishna product import...\n');

  // ── STEP 1: CLEAR EVERYTHING ──
  run('DELETE FROM product_variants');
  run('DELETE FROM products');
  run('DELETE FROM categories');
  console.log('✅ Cleared old products, variants and categories');

  // Reset auto-increment
  run("DELETE FROM sqlite_sequence WHERE name='products'");
  run("DELETE FROM sqlite_sequence WHERE name='categories'");
  run("DELETE FROM sqlite_sequence WHERE name='product_variants'");

  // ── STEP 2: INSERT CATEGORIES ──
  const categories = [
    [1, 'Cashew Sweets',            '⭐', 'cashew-sweets',     'sweet'],
    [2, 'Indian Sweets',             '🍬', 'indian-sweets',     'sweet'],
    [3, 'Laddus',                    '🟡', 'laddus',            'sweet'],
    [4, 'Milk Sweets',               '🥛', 'milk-sweets',       'sweet'],
    [5, 'Sugar Free Sweets',         '💚', 'sugar-free',        'sweet'],
    [6, 'Telugu Traditional Sweets', '🏺', 'telugu-traditional','sweet'],
    [7, 'Khara / Snaks',             '🌶️', 'khara-snaks',       'namkeen'],
  ];

  categories.forEach(([id, name, emoji, slug, type]) => {
    run('INSERT INTO categories (id,name,description,image) VALUES (?,?,?,?)',
      [id, name, name + ' — MithaiKrishna', emoji]);
  });
  console.log('✅ Categories created:', categories.length);

  // ── STEP 3: PRODUCT DATA ──
  // [category_id, name, description, price_500g, is_featured]
  const products = [
    // CASHEW SWEETS
    [1,'Assorted Cashew Dry Fruit Sweets','Premium mixed cashew and dry fruit sweets',699,1],
    [1,'Cashew Kathili','Classic cashew katli with silver leaf',699,1],
    [1,'Cashew Burfi','Rich cashew burfi made with pure ghee',699,0],
    [1,'Badam Burfi','Delicious almond burfi',699,0],
    [1,'Cashew Chekki','Traditional cashew chikki',699,0],
    [1,'Dry Fruit Chekki','Mixed dry fruit chikki',699,0],
    [1,'Cashew Bite','Bite-sized cashew treats',699,0],
    [1,'Cashew Choco Bite','Chocolate cashew bites',699,0],
    [1,'Anjeer Bites','Fig and cashew bites',699,0],
    [1,'Cashew Chocolate Rolls','Cashew rolls with chocolate coating',699,0],
    [1,'Cashew Rolls','Classic cashew rolls',699,0],
    [1,'Bellam Cashew Sweet','Jaggery cashew sweet',699,0],
    [1,'Cashew Butterscotch Roll','Butterscotch flavoured cashew rolls',699,0],
    [1,'Protein Chikki','High protein chikki',699,0],
    // INDIAN SWEETS
    [2,'Grape Halwa','Sweet grape flavoured halwa',349,0],
    [2,'Dry Fruit Halwa','Rich dry fruit halwa',349,0],
    [2,'Badam Halwa','Red almond halwa made with pure ghee',349,1],
    [2,'Pista Halwa','Green pistachio halwa',349,0],
    [2,'Cashew Halwa','Smooth cashew halwa',349,0],
    [2,'Mango Halwa','Fresh mango flavoured halwa',349,0],
    [2,'Madugula Halwa','Special Madugula style halwa',349,0],
    [2,'Carrot Halwa','Classic gajar ka halwa',349,0],
    [2,'Gummadi Halwa','Traditional pumpkin halwa',349,0],
    [2,'Bellam Halwa','Jaggery based halwa',349,0],
    [2,'Assorted Sweets','Mixed Indian sweets assortment',349,0],
    [2,'Yellow Sompapidi','Classic yellow sompapidi',349,0],
    [2,'White Sompapidi','White sompapidi',349,0],
    [2,'Banarasi Sompapidi','Banarasi style sompapidi',349,0],
    [2,'Ragi Sompapidi','Healthy ragi sompapidi',349,0],
    [2,'Soan Patti','Melt-in-mouth soan patti',399,0],
    [2,'Soft Mysore Pak','Soft ghee Mysore pak',349,1],
    [2,'Milk Mysore Pak','Milk based Mysore pak',349,0],
    [2,'Cashew Mysore Pak','Cashew Mysore pak',349,0],
    [2,'Carrot Mysore Pak','Carrot flavoured Mysore pak',349,0],
    [2,'Badam Biscuit','Almond biscuit sweet',349,0],
    [2,'Mysore Pak Hard','Traditional hard Mysore pak',349,0],
    [2,'Besan Burfi','Classic gram flour burfi',349,0],
    [2,'Butterscotch','Sweet butterscotch treat',349,0],
    // LADDUS
    [3,'Malai Ball','Creamy malai laddu',349,0],
    [3,'Sugar Sunnundallu','Traditional sugar laddu',349,0],
    [3,'Bellam Sunnundallu','Jaggery laddu',349,0],
    [3,'Ragi Laddu','Healthy finger millet laddu',349,0],
    [3,'Besan Laddu','Classic gram flour laddu',349,0],
    [3,'Dry Fruit Laddu','Premium dry fruit laddu',399,0],
    [3,'Milk Laddu','Soft milk laddu',349,0],
    [3,'Badam Laddu','Almond laddu',349,0],
    [3,'Motichur Laddu','Classic motichur laddu',349,1],
    [3,'Nuvvulu Laddu','Sesame laddu',349,0],
    [3,'Annamaiya Laddu','Special Tirupati style laddu',349,0],
    [3,'Boondi Laddu','Traditional boondi laddu',349,0],
    [3,'Kova Koberi Kajjikayalu','Coconut kova kajjikayalu',349,0],
    // MILK SWEETS
    [4,'Kalajam','Soft kalajam in sugar syrup',349,0],
    [4,'Gulab Jamun','Classic gulab jamun',349,1],
    [4,'Angoor Gulab Jamun','Bite-sized angoor gulab jamun',349,0],
    [4,'Chocolate Horlicks Burfi','Chocolate Horlicks burfi',349,0],
    [4,'Horlicks Burfi','Classic Horlicks burfi',349,0],
    [4,'Ice Cream Burfi','Ice cream flavoured burfi',349,0],
    [4,'Badam Ice Cream Burfi','Almond ice cream burfi',349,0],
    [4,'Pista Burfi','Pistachio burfi',349,0],
    [4,'Chocolate Burfi','Rich chocolate burfi',349,0],
    [4,'Kala Kand','Classic kala kand',399,0],
    [4,'White Kalakand','White kalakand',399,0],
    [4,'White Peda','Soft white peda',349,0],
    [4,'Brown Peda','Classic brown peda',349,0],
    [4,'Special Doodh Peda','Premium milk peda',349,0],
    [4,'Badam Roll','Almond roll',349,0],
    [4,'Kova Burfi','Classic kova burfi',349,0],
    // SUGAR FREE
    [5,'Kalakand Sugar Free','Sugar free kalakand',499,0],
    [5,'Cashew Katli Sugar Free','Sugar free cashew katli',799,0],
    // TELUGU TRADITIONAL
    [6,'Malai Puri','Soft malai puri',399,0],
    [6,'Badusha','Classic badusha',349,0],
    [6,'Kova Kaja','Soft kova kaja',349,0],
    [6,'Nellore Mali Kaja','Special Nellore kaja',349,0],
    [6,'Sugar Pootharekulu','Paper sweet with dry fruits',449,1],
    [6,'Bellam Pootharekulu','Jaggery pootharekulu with dry fruits',449,0],
    [6,'Tapaswarama Kaja','Traditional Tapaswarama kaja',349,0],
    [6,'Kakinada Kaja','Famous Kakinada kaja',349,0],
    [6,'Nuvvulu Ariselu','Sesame ariselu',349,0],
    [6,'Bobbatlu','Sweet lentil flatbread',349,0],
    [6,'Ariselu','Traditional ariselu',349,0],
    [6,'Boorelu','Sweet stuffed boorelu',349,0],
    [6,'Pakundalu','Traditional pakundalu',349,0],
    [6,'Pongadalu','Festival pongadalu',349,0],
    [6,'Jangri','Crispy jangri',349,0],
    [6,'Kajjikayalu','Traditional kajjikayalu',349,0],
    // KHARA / SNAKS
    [7,'Salted Cashew Nuts','Premium salted cashew nuts',799,1],
    [7,'Masala Cashew Nuts','Spicy masala cashew nuts',799,0],
    [7,'Peri Peri Cashew Nuts','Peri peri flavoured cashews',799,0],
    [7,'Cashew 65','Spicy cashew 65',699,0],
    [7,'Atakulu Mixture','Crispy atakulu mixture',329,0],
    [7,'Dal Mixture','Classic dal mixture',329,0],
    [7,'Navaratna Mixture','Nine ingredient mixture',329,0],
    [7,'Special Mixture','Special spicy mixture',329,0],
    [7,'Cashew Pakodi','Crispy cashew pakodi',329,0],
    [7,'Boondi','Classic spicy boondi',329,0],
    [7,'Cornflakes Mixture','Crunchy cornflakes mixture',329,0],
    [7,'Bellam Gavalu','Sweet jaggery gavalu',329,0],
    [7,'Jantikalu','Crispy jantikalu',329,0],
    [7,'Puvvulu Sweet','Rose shaped sweet puvvulu fried in pure ghee',299,0],
    [7,'Puvvulu Karam','Rose shaped spicy puvvulu fried in pure ghee',299,0],
    [7,'Chegodi','Classic chegodi',329,0],
    [7,'Big Chegodi','Large sized chegodi',329,0],
    [7,'Chekkalu','Crispy chekkalu',329,0],
    [7,'Karampusa Sev','Crispy sev',329,0],
    [7,'Nimki','Classic nimki',329,0],
    [7,'Murukulu','Traditional murukulu',329,0],
    [7,'Ribbon Pakoda','Crispy ribbon pakoda',329,0],
  ];

  // Variant pricing by category/product
  function getVariantPrices(catId, name, price500) {
    const n = name.toLowerCase();
    if (catId === 1) return { '250g':349, '500g':699, '1kg':1399 };
    if (catId === 5 && n.includes('cashew')) return { '250g':399, '500g':799, '1kg':1599 };
    if (catId === 5) return { '250g':249, '500g':499, '1kg':999 };
    if (n.includes('soan patti')) return { '250g':199, '500g':399, '1kg':799 };
    if (n.includes('badam biscuit')) return { '250g':199, '500g':349, '1kg':799 };
    if (n.includes('dry fruit laddu')) return { '250g':199, '500g':399, '1kg':799 };
    if (n.includes('kala kand') || n.includes('kalakand')) return { '250g':199, '500g':399, '1kg':799 };
    if (n.includes('malai puri')) return { '250g':199, '500g':399, '1kg':799 };
    if (n.includes('pootharekulu')) return { '250g':225, '500g':449, '1kg':899 };
    if (n.includes('salted cashew') || n.includes('masala cashew') || n.includes('peri peri')) return { '250g':399, '500g':799, '1kg':1599 };
    if (n.includes('cashew 65')) return { '250g':349, '500g':699, '1kg':1399 };
    if (n.includes('puvvulu')) return { '250g':149, '500g':299, '1kg':599 };
    if (catId === 7) return { '250g':165, '500g':329, '1kg':659 };
    return { '250g':180, '500g':349, '1kg':699 };
  }

  // Insert products and variants
  let inserted = 0;
  let variantCount = 0;

  products.forEach(([catId, name, desc, price, featured]) => {
    run('INSERT INTO products (name,description,price,category_id,image,weight,stock,is_featured,is_available,type) VALUES (?,?,?,?,null,?,100,?,1,?)',
      [name, desc, price, catId, '500g', featured, catId === 7 ? 'namkeen' : 'sweet']);

    const rows = query('SELECT id FROM products WHERE name=? ORDER BY id DESC LIMIT 1', [name]);
    if (!rows.length) return;
    const pid = rows[0].id;
    inserted++;

    const prices = getVariantPrices(catId, name, price);
    [['250g', prices['250g']], ['500g', prices['500g']], ['1kg', prices['1kg']]].forEach(([w, p], i) => {
      if (p) {
        run('INSERT INTO product_variants (product_id,weight,price,stock,is_available) VALUES (?,?,?,100,?)',
          [pid, w, p, i === 1 ? 1 : 0]);
        variantCount++;
      }
    });
  });

  // ── FINAL SUMMARY ──
  const finalProds = query('SELECT COUNT(*) as c FROM products')[0].c;
  const finalCats  = query('SELECT COUNT(*) as c FROM categories')[0].c;
  const finalVars  = query('SELECT COUNT(*) as c FROM product_variants')[0].c;

  console.log('✅ Products inserted:', finalProds);
  console.log('✅ Categories:', finalCats);
  console.log('✅ Variants:', finalVars);

  console.log('\n📋 Products by category:');
  const byCat = query('SELECT c.name, COUNT(p.id) as cnt FROM categories c LEFT JOIN products p ON p.category_id=c.id GROUP BY c.id ORDER BY c.id');
  byCat.forEach(r => console.log(' ', r.name + ':', r.cnt));

  console.log('\n🎉 Import complete! Restart server to see changes.');
  process.exit(0);

}).catch(e => { console.error('Error:', e); process.exit(1); });
