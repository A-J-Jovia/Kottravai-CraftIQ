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

async function seed() {
  const productsPath = path.join(__dirname, '..', 'data', 'products.json');
  const rawProducts = JSON.parse(fs.readFileSync(productsPath, 'utf-8'));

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
