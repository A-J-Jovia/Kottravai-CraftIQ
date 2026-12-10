const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load backend/.env first, fallback to root .env if present
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const hampersRouter = require('./routes/hampers');
const briefsRouter = require('./routes/briefs');
const uploadsRouter = require('./routes/uploads');
const quotesRouter = require('./routes/quotes');
const productsRouter = require('./routes/products');
const settingsRouter = require('./routes/settings');
const adminRouter = require('./routes/admin');
const { getStorageMode, UPLOADS_DIR } = require('./services/storageService');

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kottravai_gifting';

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/api/hampers', hampersRouter);
app.use('/api/briefs', briefsRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/quotes', quotesRouter);
app.use('/api/products', productsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/admin', adminRouter);

const MONGO_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

app.get('/api/health', (req, res) => {
  const readyState = mongoose.connection.readyState;
  const storageMode = getStorageMode();

  res.json({
    status: readyState === 1 ? 'ok' : 'degraded',
    service: 'Kottravai AI Enterprise Gifting API',
    mongodb: {
      connected: readyState === 1,
      state: MONGO_STATES[readyState] || 'unknown',
      database: mongoose.connection.name || null,
    },
    storage: {
      mode: storageMode,
      label: storageMode === 's3' ? 'AWS S3 (Signed URLs)' : 'Local Disk (/backend/uploads)',
    },
    timestamp: new Date().toISOString(),
  });
});

async function startServer() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(`Connected to MongoDB (${mongoose.connection.name})`);
  } catch (err) {
    console.error('MongoDB initial connection failed:', err.message);
  }

  app.listen(PORT, () => {
    console.log(`Kottravai backend listening on http://localhost:${PORT} [storage=${getStorageMode()}]`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
