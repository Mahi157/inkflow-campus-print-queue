const express = require('express');
const mongoose = require('mongoose');

const Grievance = require('../models/Grievance');
const { VALID_CATEGORIES } = Grievance;
const verifyShopkeeper = require('../middleware/auth');

const router = express.Router();

const grievanceCounterSchema = new mongoose.Schema({
  key: { type: String, unique: true },
  seq: { type: Number, default: 0 },
});

const GrievanceCounter =
  mongoose.models.GrievanceCounter ||
  mongoose.model('GrievanceCounter', grievanceCounterSchema);

async function getNextTicketId() {
  const doc = await GrievanceCounter.findOneAndUpdate(
    { key: 'grievance' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return `#GRV-${100 + doc.seq}`;
}

// POST /api/grievances - Public: student submits a grievance ticket
router.post('/', async (req, res) => {
  try {
    const tokenNumber = String(req.body?.tokenNumber || '').trim().toUpperCase();
    const studentName = String(req.body?.studentName || '').trim();
    const rollNumber = String(req.body?.rollNumber || '').trim().toUpperCase();
    const category = String(req.body?.category || 'Other').trim();
    const description = String(req.body?.description || '').trim();

    if (!studentName) {
      return res.status(400).json({ error: 'Student name is required.' });
    }
    if (!rollNumber) {
      return res.status(400).json({ error: 'Roll number is required.' });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Invalid grievance category.' });
    }
    if (!description) {
      return res.status(400).json({ error: 'Please describe the issue.' });
    }

    const ticketId = await getNextTicketId();

    const grievance = await Grievance.create({
      ticketId,
      tokenNumber,
      studentName,
      rollNumber,
      category,
      description,
      status: 'Open',
    });

    return res.status(201).json({ grievance });
  } catch (err) {
    console.error('Error creating grievance:', err);
    return res.status(500).json({ error: 'Failed to submit grievance.' });
  }
});

// GET /api/grievances/admin - Protected: list all grievances newest-first
router.get('/admin', verifyShopkeeper, async (_req, res) => {
  try {
    const grievances = await Grievance.find({}).sort({ createdAt: -1 }).lean();
    const openCount = grievances.filter((g) => g.status === 'Open').length;

    return res.json({
      grievances,
      openCount,
    });
  } catch (err) {
    console.error('Error fetching grievances:', err);
    return res.status(500).json({ error: 'Failed to load grievances.' });
  }
});

// PATCH /api/grievances/admin/:id/resolve - Protected: mark grievance as Resolved
router.patch('/admin/:id/resolve', verifyShopkeeper, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid grievance ID.' });
    }

    const grievance = await Grievance.findByIdAndUpdate(
      id,
      { $set: { status: 'Resolved' } },
      { new: true }
    ).lean();

    if (!grievance) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    return res.json({ grievance });
  } catch (err) {
    console.error('Error resolving grievance:', err);
    return res.status(500).json({ error: 'Failed to resolve grievance.' });
  }
});

module.exports = router;
