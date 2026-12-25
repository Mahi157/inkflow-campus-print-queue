const express = require('express');
const ShopStatus = require('../models/ShopStatus');
const verifyShopkeeper = require('../middleware/auth');

const router = express.Router();

// GET /api/shop/status - Public shop open/paused status
router.get('/status', async (_req, res) => {
  try {
    const status = await ShopStatus.getStatus();
    return res.json(status);
  } catch (err) {
    console.error('Error fetching shop status:', err);
    return res.status(500).json({ error: 'Failed to load shop status.' });
  }
});

// PATCH /api/shop/status - Protected: toggle shop open/paused and notice message
router.patch('/status', verifyShopkeeper, async (req, res) => {
  try {
    const updates = {};
    if (req.body?.isOpen !== undefined) {
      updates.isOpen = Boolean(req.body.isOpen);
    }
    if (req.body?.noticeMessage !== undefined) {
      updates.noticeMessage = String(req.body.noticeMessage || '').trim().slice(0, 200);
    }

    const doc = await ShopStatus.findOneAndUpdate(
      { key: 'default' },
      { $set: updates, $setOnInsert: { key: 'default' } },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    return res.json({
      isOpen: doc.isOpen,
      noticeMessage: doc.noticeMessage || '',
    });
  } catch (err) {
    console.error('Error updating shop status:', err);
    return res.status(500).json({ error: 'Failed to update shop status.' });
  }
});

module.exports = router;
