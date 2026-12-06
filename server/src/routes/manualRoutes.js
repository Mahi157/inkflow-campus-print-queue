const express = require('express');
const mongoose = require('mongoose');

const LabManual = require('../models/LabManual');
const verifyShopkeeper = require('../middleware/auth');
const {
  ensureMultiSemesterCatalog,
  SEMESTER_ORDER,
  sortSemesters,
  sortManuals,
} = require('../utils/seedManuals');

const router = express.Router();

// GET /api/manuals - Safe, self-healing multi-semester catalog listing
router.get('/', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error: 'Database connection is not ready yet. Please try again in a moment.',
      });
    }

    // Self-heal if collection is empty or missing multi-semester catalog variety
    try {
      await ensureMultiSemesterCatalog();
    } catch (seedErr) {
      console.warn('Self-healing lab manual seed warning:', seedErr.message);
    }

    const semesterFilter = String(req.query.semester || '').trim();
    const allManualsRaw = await LabManual.find({}).lean();
    const normalizedManuals = allManualsRaw.map((m) => ({
      ...m,
      title: m.title || 'Untitled Manual',
      subjectCode: String(m.subjectCode || 'GEN-000').toUpperCase(),
      semester: String(m.semester || 'All Semesters').trim() || 'All Semesters',
      price: Number.isFinite(Number(m.price)) ? Number(m.price) : 0,
      stock: Number.isFinite(Number(m.stock)) ? Number(m.stock) : 0,
      isAvailable: m.isAvailable !== false,
    }));

    const semesters = sortSemesters([
      ...SEMESTER_ORDER,
      ...normalizedManuals.map((m) => m.semester),
    ]);

    const filtered =
      semesterFilter && semesterFilter.toLowerCase() !== 'all'
        ? normalizedManuals.filter(
            (m) => m.semester.toLowerCase() === semesterFilter.toLowerCase()
          )
        : normalizedManuals;

    return res.json({
      manuals: sortManuals(filtered),
      semesters,
    });
  } catch (err) {
    console.error('Error fetching lab manuals:', err);
    return res.status(500).json({
      error: 'Failed to load lab manuals.',
      details: process.env.NODE_ENV === 'production' ? undefined : err.message,
    });
  }
});

// POST /api/manuals/admin - Protected: add a new lab manual / practical file
router.post('/admin', verifyShopkeeper, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const subjectCode = String(req.body?.subjectCode || '').trim().toUpperCase();
    const semester = String(req.body?.semester || '3rd Sem').trim() || '3rd Sem';
    const price = Number(req.body?.price);
    const stock =
      req.body?.stock === undefined || req.body?.stock === ''
        ? 30
        : Number.parseInt(req.body.stock, 10);
    const isAvailable =
      req.body?.isAvailable === undefined ? true : Boolean(req.body.isAvailable);

    if (!title) {
      return res.status(400).json({ error: 'Manual title is required.' });
    }
    if (!subjectCode) {
      return res.status(400).json({ error: 'Subject code is required.' });
    }
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ error: 'Price must be a valid non-negative number.' });
    }
    if (!Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer.' });
    }

    const manual = await LabManual.create({
      title,
      subjectCode,
      semester,
      price: Math.round((price + Number.EPSILON) * 100) / 100,
      stock,
      isAvailable,
    });

    return res.status(201).json({ manual });
  } catch (err) {
    console.error('Error creating lab manual:', err);
    return res.status(500).json({ error: 'Failed to add lab manual.' });
  }
});

// PATCH /api/manuals/admin/:id - Protected: update price, stock, or availability
router.patch('/admin/:id', verifyShopkeeper, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid manual ID.' });
    }

    const updates = {};

    if (req.body?.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title) {
        return res.status(400).json({ error: 'Title cannot be empty.' });
      }
      updates.title = title;
    }

    if (req.body?.subjectCode !== undefined) {
      const subjectCode = String(req.body.subjectCode).trim().toUpperCase();
      if (!subjectCode) {
        return res.status(400).json({ error: 'Subject code cannot be empty.' });
      }
      updates.subjectCode = subjectCode;
    }

    if (req.body?.semester !== undefined) {
      const semester = String(req.body.semester).trim();
      if (!semester) {
        return res.status(400).json({ error: 'Semester cannot be empty.' });
      }
      updates.semester = semester;
    }

    if (req.body?.price !== undefined) {
      const price = Number(req.body.price);
      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({ error: 'Price must be a valid non-negative number.' });
      }
      updates.price = Math.round((price + Number.EPSILON) * 100) / 100;
    }

    if (req.body?.stock !== undefined) {
      const stock = Number.parseInt(req.body.stock, 10);
      if (!Number.isInteger(stock) || stock < 0) {
        return res.status(400).json({ error: 'Stock must be a non-negative integer.' });
      }
      updates.stock = stock;
    }

    if (req.body?.isAvailable !== undefined) {
      updates.isAvailable = Boolean(req.body.isAvailable);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid update fields provided.' });
    }

    const manual = await LabManual.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!manual) {
      return res.status(404).json({ error: 'Lab manual not found.' });
    }

    return res.json({ manual });
  } catch (err) {
    console.error('Error updating lab manual:', err);
    return res.status(500).json({ error: 'Failed to update lab manual.' });
  }
});

module.exports = router;
