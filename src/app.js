const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { initializeDatabase } = require('./models/database');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Security Middleware ──────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// ─── Rate Limiting ────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' }
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many login attempts, please try again later.' }
});
app.use('/api', globalLimiter);
app.use('/api/auth/login', authLimiter);

// ─── Body Parsing ─────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Logging ──────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

// ─── Static (API Explorer UI) ─────────────────────────────
app.use(express.static(path.join(__dirname, '../public')));

// ─── Routes ───────────────────────────────────────────────
app.use('/api', routes);

// ─── Global Error Handler ─────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    timestamp: new Date().toISOString()
  });
});

// ─── Start Server ─────────────────────────────────────────
async function startServer() {
  try {
    await initializeDatabase();
    console.log('✅ Database initialized successfully');
    app.listen(PORT, () => {
      console.log(`🚀 Finance Dashboard API running on http://localhost:${PORT}/api`);
      console.log(`🖥️  API Explorer UI:       http://localhost:${PORT}`);
      console.log(`📋 Health check:           http://localhost:${PORT}/api/health`);
      console.log(`\n🔑 Default Credentials:`);
      console.log(`   Admin:    admin@finance.com   / Admin@123`);
      console.log(`   Analyst:  analyst@finance.com / Analyst@123`);
      console.log(`   Viewer:   viewer@finance.com  / Viewer@123`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
module.exports = app;
