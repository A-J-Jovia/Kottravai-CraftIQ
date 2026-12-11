const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const Product = require('./models/Product');
const BrandingOption = require('./models/BrandingOption');
const PriceSlab = require('./models/PriceSlab');
const Settings = require('./models/Settings');
const Quote = require('./models/Quote');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kottravai_gifting';

const SETTINGS_SEED = {
  key: 'singleton',
  box_max_items: 4,
  box_max_size_units: 8,
  packaging_cost_paise: 8000, // ₹80
  intra_state_freight_paise: 1500000, // ₹15,000
  inter_state_freight_paise: 2500000, // ₹25,000
  seller_state: 'Tamil Nadu',
  proof_days: 3,
  qc_packing_days: 2,
  transit_days: 3,
  quote_validity_days: 15,
  gst_mode: 'bundled',
  employee_tax_limit_paise: 500000, // ₹5,000
  client_tds_limit_paise: 2000000, // ₹20,000 (Section 194R)
};

const BRANDING_OPTIONS_SEED = [
  {
    method: 'engraving',
    cost_per_unit_paise: 4000, // ₹40/unit
    setup_fee_paise: 500000, // ₹5,000
    daily_capacity: 250,
  },
  {
    method: 'sleeve_print',
    cost_per_unit_paise: 2500, // ₹25/unit
    setup_fee_paise: 300000, // ₹3,000
    daily_capacity: 400,
  },
  {
    method: 'none',
    cost_per_unit_paise: 0,
    setup_fee_paise: 0,
    daily_capacity: 9999,
  },
];

function buildPriceSlabsForProducts(insertedProducts) {
  const slabs = [];
  // Keep the first 3 Section-10 benchmark products at exact base prices across all slabs,
  // and give products 4..25 realistic volume slab discounts (50-199, 200-499, 500+).
  insertedProducts.forEach((product, idx) => {
    const base = product.price_paise;
    if (idx < 3) {
      slabs.push(
        { product_id: product._id, min_qty: 50, max_qty: 199, unit_price_paise: base },
        { product_id: product._id, min_qty: 200, max_qty: 499, unit_price_paise: base },
        { product_id: product._id, min_qty: 500, max_qty: null, unit_price_paise: base }
      );
    } else {
      const roundTo100 = (val) => Math.max(1000, Math.round(val / 100) * 100);
      slabs.push(
        { product_id: product._id, min_qty: 50, max_qty: 199, unit_price_paise: base },
        { product_id: product._id, min_qty: 200, max_qty: 499, unit_price_paise: roundTo100(base * 0.94) },
        { product_id: product._id, min_qty: 500, max_qty: null, unit_price_paise: roundTo100(base * 0.88) }
      );
    }
  });
  return slabs;
}

const SKU_DEFAULT_PHOTOS = {
  'Handcrafted Brass & Copper Flask': 'https://images.unsplash.com/photo-1739484440756-03afc18ca096?auto=format&fit=crop&w=800&q=85',
  'Upcycled Banana Fiber Desk Organizer': 'https://images.unsplash.com/photo-1622153093514-4dd0078ac132?auto=format&fit=crop&w=800&q=85',
  'Seed Paper & Cork Executive Journal': 'https://images.unsplash.com/photo-1654542645844-590f5b8c146a?auto=format&fit=crop&w=800&q=85',
  'Chettinad Terracotta Espresso Mug Set': 'https://images.unsplash.com/photo-1776975817012-c7a78c430e9e?auto=format&fit=crop&w=800&q=85',
  'Thoothukudi Palmyra Leaf Utility Basket': 'https://images.unsplash.com/photo-1455669175216-9017c9b02fc6?auto=format&fit=crop&w=800&q=85',
  'Polished Coconut Shell Serving Bowl Pair': 'https://images.unsplash.com/photo-1651589822716-2bb531112b8a?auto=format&fit=crop&w=800&q=85',
  'Organic Little Millet & Jaggery Granola Jar': 'https://images.unsplash.com/photo-1724441980123-aca7911329d0?auto=format&fit=crop&w=800&q=85',
  'Hand-Carved Neem Wood Grooming Comb': 'https://images.unsplash.com/photo-1680670500665-22e480bcb0fa?auto=format&fit=crop&w=800&q=85',
  'Erode Handloom Ikat 14-inch Laptop Sleeve': 'https://images.unsplash.com/photo-1524679813234-66a389fe1a42?auto=format&fit=crop&w=800&q=85',
  'Nilgiri Single-Origin Orthodox Tea Caddy': 'https://images.unsplash.com/photo-1606163017137-888c0177b3dd?auto=format&fit=crop&w=800&q=85',
  'Bamboo & Recycled Brass Pen Set': 'https://images.unsplash.com/photo-1518674660708-0e2c0473e68e?auto=format&fit=crop&w=800&q=85',
  'Kanchipuram Cotton & Jute Tote Bag': 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=85',
  'Beeswax & Vetiver Soy Candle in Brass Urli': 'https://images.unsplash.com/photo-1643122966676-29e8597257f7?auto=format&fit=crop&w=800&q=85',
  'Handcrafted Rosewood & Brass Coaster Set (4 pcs)': 'https://images.unsplash.com/photo-1586904118338-8ce35f4417dc?auto=format&fit=crop&w=800&q=85',
  'Kodaikanal Wildflower Honey & Dipper Duo': 'https://images.unsplash.com/photo-1654515722385-c684c5331c04?auto=format&fit=crop&w=800&q=85',
  'Korai Grass Foldable Table Runner': 'https://images.unsplash.com/photo-1775806099746-1b0252615522?auto=format&fit=crop&w=800&q=85',
  'Artisan Copper Tumbler Pair (Hammered)': 'https://images.unsplash.com/photo-1503726800290-d5f1a00e05b0?auto=format&fit=crop&w=800&q=85',
  'Upcycled Cotton Rag Desk Planner & Sticky Pad': 'https://images.unsplash.com/photo-1591195852468-03a01d1375d6?auto=format&fit=crop&w=800&q=85',
  'Spiced Filter Coffee & Brass Davara Set': 'https://images.unsplash.com/photo-1758387941825-a6ecaec9c14d?auto=format&fit=crop&w=800&q=85',
  'Banana Fiber & Cork Tech Cable Pouch': 'https://images.unsplash.com/photo-1573036122728-a64d279b7f40?auto=format&fit=crop&w=800&q=85',
  'Terracotta Self-Watering Desk Planter': 'https://images.unsplash.com/photo-1468531390554-9f62f9767a87?auto=format&fit=crop&w=800&q=85',
  'Handloom Kalamkari Silk-Cotton Stole': 'https://images.unsplash.com/photo-1562869929-bda0650edb1f?auto=format&fit=crop&w=800&q=85',
  'Artisan Moringa & Curry Leaf Millet Cookies': 'https://images.unsplash.com/photo-1631311253861-52eaf0337adb?auto=format&fit=crop&w=800&q=85',
  'Bamboo Insulated Flask with Tea Infuser': 'https://images.unsplash.com/photo-1794229904392-e3ae929fc755?auto=format&fit=crop&w=800&q=85',
  'Herbal Bath & Lemongrass Soap Trio': 'https://images.unsplash.com/photo-1584305574647-0cc949a2bb9f?auto=format&fit=crop&w=800&q=85',
};

async function seed() {
  const productsPath = path.join(__dirname, '..', 'data', 'products.json');
  const rawProducts = JSON.parse(fs.readFileSync(productsPath, 'utf-8')).map((item) => ({
    ...item,
    image_url: item.image_url || SKU_DEFAULT_PHOTOS[item.name] || null,
  }));

  if (!Array.isArray(rawProducts) || rawProducts.length !== 25) {
    throw new Error(`Expected 25 products in ${productsPath}, found ${rawProducts.length}`);
  }

  await mongoose.connect(MONGO_URI);
  console.log(`Connected to MongoDB: ${mongoose.connection.name}`);

  await Promise.all([
    Product.deleteMany({}),
    BrandingOption.deleteMany({}),
    PriceSlab.deleteMany({}),
    Settings.deleteMany({}),
    Quote.deleteMany({}),
  ]);
  console.log('Cleared existing collections (Product, BrandingOption, PriceSlab, Settings, Quote).');

  const settings = await Settings.create(SETTINGS_SEED);
  const brandingOptions = await BrandingOption.insertMany(BRANDING_OPTIONS_SEED);
  const products = await Product.insertMany(rawProducts);
  const slabsData = buildPriceSlabsForProducts(products);
  const slabs = await PriceSlab.insertMany(slabsData);

  console.log(`Seeded Settings (gst_mode=${settings.gst_mode}, packaging=${settings.packaging_cost_paise} paise)`);
  console.log(`Seeded ${brandingOptions.length} BrandingOptions`);
  console.log(`Seeded ${products.length} Products (is_simulated=true)`);
  console.log(`Seeded ${slabs.length} PriceSlabs`);

  await mongoose.disconnect();
  console.log('Seeding complete.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
