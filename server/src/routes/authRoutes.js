const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');

const router = express.Router();

function safeCompareStrings(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { pin } = req.body || {};

  if (pin === undefined || pin === null || String(pin).trim() === '') {
    return res.status(400).json({ error: 'PIN is required.' });
  }

  const configuredPin = process.env.SHOPKEEPER_PIN;
  const jwtSecret = process.env.JWT_SECRET;

  if (!configuredPin || !jwtSecret) {
    return res.status(500).json({
      error: 'Server authentication is not configured properly.',
    });
  }

  if (!safeCompareStrings(String(pin).trim(), String(configuredPin).trim())) {
    return res.status(401).json({ error: 'Invalid shopkeeper PIN.' });
  }

  const token = jwt.sign({ role: 'shopkeeper' }, jwtSecret, {
    expiresIn: '12h',
  });

  return res.json({
    token,
    role: 'shopkeeper',
    expiresIn: '12h',
  });
});

module.exports = router;
