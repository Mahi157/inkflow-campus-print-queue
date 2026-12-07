const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const serverEnvPath = path.resolve(__dirname, '.env');
const rootEnvPath = path.resolve(__dirname, '../.env');

if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

const express = require('express');
const cors = require('cors');
const multer = require('multer');

const connectDB = require('./src/config/db');
const seedLabManuals = require('./src/utils/seedManuals');
const authRoutes = require('./src/routes/authRoutes');
const orderRoutes = require('./src/routes/orderRoutes');
const manualRoutes = require('./src/routes/manualRoutes');
const shopRoutes = require('./src/routes/shopRoutes');
const grievanceRoutes = require('./src/routes/grievanceRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'InkFlow API',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/manuals', manualRoutes);
app.use('/api/shop', shopRoutes);
app.use('/api/grievances', grievanceRoutes);

// 404 handler for unmatched API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve built React frontend in production
if (process.env.NODE_ENV === 'production') {
  const publicDir = path.join(__dirname, 'public');
  app.use(express.static(publicDir));

  app.get('*', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Each file must be smaller than 25 MB.' });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ error: 'You can upload up to 10 files per order.' });
    }
    return res.status(400).json({ error: err.message });
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error.';
  if (statusCode >= 500) {
    console.error('Unhandled server error:', err);
  }
  return res.status(statusCode).json({ error: message });
});

async function startServer() {
  try {
    await connectDB();
    await seedLabManuals();
    app.listen(PORT, () => {
      console.log(`InkFlow server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start InkFlow server:', err.message);
    process.exit(1);
  }
}

startServer();
