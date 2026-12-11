const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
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
const brandingRouter = require('./routes/branding');
const artisansRouter = require('./routes/artisans');
const adminRouter = require('./routes/admin');
const authRouter = require('./routes/auth');
const { getStorageMode, UPLOADS_DIR } = require('./services/storageService');

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kottravai_gifting';

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const defaultCorsOrigins = 'http://localhost:5173,http://127.0.0.1:5173';
const allowedCorsOrigins = (process.env.CORS_ORIGIN || defaultCorsOrigins)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedCorsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts, please try again later.' },
});

const briefParseLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many brief parse requests, please slow down.' },
});

const apiWriteLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please wait a moment and try again.' },
});

app.use('/api/hampers', apiWriteLimiter, hampersRouter);
app.use('/api/briefs/parse', briefParseLimiter);
app.use('/api/briefs', briefsRouter);
app.use('/api/uploads', apiWriteLimiter, uploadsRouter);
app.use('/api/quotes', quotesRouter);
app.use('/api/products', productsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/branding', brandingRouter);
app.use('/api/artisans', artisansRouter);
app.use('/api/auth', apiWriteLimiter, authRouter);
app.use('/api/admin/login', adminLoginLimiter);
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

app.use('/api', (req, res) => {
  res.status(404).json({
    error: `API route not found: ${req.method} ${req.originalUrl}`,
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
