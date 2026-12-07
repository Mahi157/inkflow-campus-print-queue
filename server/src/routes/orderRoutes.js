const fs = require('fs');
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const pdfParse = require('pdf-parse');

const Order = require('../models/Order');
const { VALID_STATUSES, VALID_PRINT_TYPES, VALID_SIDED } = Order;
const LabManual = require('../models/LabManual');
const Counter = require('../models/Counter');
const { getTodayDateKey } = Counter;
const { calculatePrice } = require('../utils/pricing');
const upload = require('../middleware/upload');
const { UPLOADS_DIR, isPdfMimeOrExt, inferMimeType } = upload;
const verifyShopkeeper = require('../middleware/auth');

const router = express.Router();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveSafeUploadPath(storedPath) {
  const candidate = path.isAbsolute(storedPath)
    ? path.resolve(storedPath)
    : path.resolve(UPLOADS_DIR, path.basename(storedPath));
  const uploadsRoot = path.resolve(UPLOADS_DIR) + path.sep;

  if (!candidate.startsWith(uploadsRoot)) {
    return null;
  }
  return candidate;
}

async function safeUnlink(filePath) {
  if (!filePath) return false;
  const resolved = resolveSafeUploadPath(filePath);
  if (!resolved) return false;

  try {
    await fs.promises.unlink(resolved);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return true;
    }
    console.error(`Failed to delete uploaded file (${resolved}):`, err.message);
    return false;
  }
}

async function safeUnlinkAll(files = []) {
  let deletedCount = 0;
  for (const f of files) {
    const filePath = typeof f === 'string' ? f : f?.filePath || f?.path;
    if (filePath) {
      const ok = await safeUnlink(filePath);
      if (ok) deletedCount += 1;
    }
  }
  return deletedCount;
}

function parseBoolean(value) {
  if (typeof value === 'boolean') return value;
  const normalized = String(value || '').toLowerCase().trim();
  return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on';
}

function parseFilePageCounts(raw) {
  if (!raw) return [];
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((val) => Number.parseInt(val, 10));
  } catch {
    return [];
  }
}

function parseLabManualRequests(raw) {
  if (!raw) return [];
  let parsed = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    parsed = JSON.parse(trimmed);
  }
  if (!Array.isArray(parsed)) {
    throw new Error('labManuals must be an array.');
  }

  const merged = new Map();
  for (const item of parsed) {
    const manualId = String(item?.manualId || '').trim();
    const quantity = Number.parseInt(item?.quantity, 10);
    if (!manualId || !mongoose.Types.ObjectId.isValid(manualId)) {
      throw new Error('One or more selected lab manuals have an invalid ID.');
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      throw new Error('Lab manual quantity must be between 1 and 50.');
    }
    merged.set(manualId, (merged.get(manualId) || 0) + quantity);
  }

  return Array.from(merged.entries()).map(([manualId, quantity]) => ({
    manualId,
    quantity,
  }));
}

async function rollbackStock(decremented) {
  if (!Array.isArray(decremented) || decremented.length === 0) return;
  await Promise.all(
    decremented.map(({ manualId, quantity }) =>
      LabManual.findByIdAndUpdate(manualId, { $inc: { stock: quantity } }).catch((err) => {
        console.error(`Failed to rollback stock for manual ${manualId}:`, err.message);
      })
    )
  );
}

// POST /api/orders - Student creates a multi-file print order, lab manual order, or both
router.post('/', upload.array('files', 10), async (req, res) => {
  const uploadedFiles = Array.isArray(req.files) ? req.files : [];
  const decrementedManuals = [];

  try {
    const studentName = String(req.body.studentName || '').trim();
    const rollNumber = String(req.body.rollNumber || '').trim().toUpperCase();
    const printType = String(req.body.printType || 'BW').trim();
    const sided = String(req.body.sided || 'Single').trim();
    const spiralBinding = parseBoolean(req.body.spiralBinding);
    const copies = Number.parseInt(req.body.copies, 10) || 1;
    const manualPageCounts = parseFilePageCounts(req.body.filePageCounts);
    const legacyManualPageCount = Number.parseInt(req.body.pageCount, 10);

    let requestedManuals = [];
    try {
      requestedManuals = parseLabManualRequests(req.body.labManuals);
    } catch (parseErr) {
      await safeUnlinkAll(uploadedFiles);
      return res.status(400).json({ error: parseErr.message });
    }

    if (uploadedFiles.length === 0 && requestedManuals.length === 0) {
      return res.status(400).json({
        error: 'Please upload at least one PDF/image file or select a lab manual.',
      });
    }

    if (!studentName) {
      await safeUnlinkAll(uploadedFiles);
      return res.status(400).json({ error: 'Student name is required.' });
    }
    if (!rollNumber) {
      await safeUnlinkAll(uploadedFiles);
      return res.status(400).json({ error: 'Roll number is required.' });
    }

    if (uploadedFiles.length > 0) {
      if (!VALID_PRINT_TYPES.includes(printType)) {
        await safeUnlinkAll(uploadedFiles);
        return res.status(400).json({ error: 'Print type must be BW or Color.' });
      }
      if (!VALID_SIDED.includes(sided)) {
        await safeUnlinkAll(uploadedFiles);
        return res.status(400).json({ error: 'Sided option must be Single or Double.' });
      }
      if (!Number.isInteger(copies) || copies < 1 || copies > 200) {
        await safeUnlinkAll(uploadedFiles);
        return res.status(400).json({ error: 'Copies must be between 1 and 200.' });
      }
    }

    // Process each uploaded file: PDFs parsed via pdf-parse, images count as 1 page
    const processedFiles = [];
    let totalPages = 0;
    let manualFallbackUsed = false;

    for (let i = 0; i < uploadedFiles.length; i += 1) {
      const f = uploadedFiles[i];
      const normalizedMime = inferMimeType(f.mimetype, f.originalname);
      const isPdf = isPdfMimeOrExt(normalizedMime, f.originalname);

      let filePageCount = 0;

      if (isPdf) {
        let detected = 0;
        try {
          const dataBuffer = await fs.promises.readFile(f.path);
          const pdfData = await pdfParse(dataBuffer);
          if (pdfData && Number.isInteger(pdfData.numpages) && pdfData.numpages > 0) {
            detected = pdfData.numpages;
          }
        } catch (parseErr) {
          console.warn(`pdf-parse fallback triggered for ${f.originalname}:`, parseErr.message);
        }

        const fallbackCandidate = Number.isInteger(manualPageCounts[i])
          ? manualPageCounts[i]
          : uploadedFiles.length === 1 && Number.isInteger(legacyManualPageCount)
            ? legacyManualPageCount
            : 0;

        if (detected > 0) {
          filePageCount = detected;
        } else if (fallbackCandidate > 0) {
          filePageCount = fallbackCandidate;
          manualFallbackUsed = true;
        } else {
          await safeUnlinkAll(uploadedFiles);
          return res.status(400).json({
            error: `Could not auto-detect page count for "${f.originalname}". Please enter its page count manually.`,
            requiresManualPageCount: true,
            failedFileName: f.originalname,
            failedFileIndex: i,
          });
        }
      } else {
        // JPG / JPEG / PNG / WEBP image counts automatically as 1 page
        filePageCount = 1;
      }

      totalPages += filePageCount;
      processedFiles.push({
        fileName: f.originalname,
        filePath: f.path,
        fileType: normalizedMime,
        pageCount: filePageCount,
      });
    }

    const pageCountSource =
      uploadedFiles.length === 0 ? 'none' : manualFallbackUsed ? 'manual' : 'detected';

    // Validate and atomically decrement lab manual stock
    const orderManuals = [];
    if (requestedManuals.length > 0) {
      for (const reqItem of requestedManuals) {
        const existing = await LabManual.findById(reqItem.manualId).lean();
        if (!existing) {
          await rollbackStock(decrementedManuals);
          await safeUnlinkAll(uploadedFiles);
          return res.status(404).json({ error: 'A selected lab manual no longer exists.' });
        }
        if (!existing.isAvailable) {
          await rollbackStock(decrementedManuals);
          await safeUnlinkAll(uploadedFiles);
          return res.status(400).json({
            error: `"${existing.title}" is currently unavailable.`,
          });
        }
        if (existing.stock < reqItem.quantity) {
          await rollbackStock(decrementedManuals);
          await safeUnlinkAll(uploadedFiles);
          return res.status(400).json({
            error: `Insufficient stock for "${existing.title}" (${existing.stock} left).`,
          });
        }

        const updatedManual = await LabManual.findOneAndUpdate(
          {
            _id: reqItem.manualId,
            isAvailable: true,
            stock: { $gte: reqItem.quantity },
          },
          { $inc: { stock: -reqItem.quantity } },
          { new: true }
        );

        if (!updatedManual) {
          await rollbackStock(decrementedManuals);
          await safeUnlinkAll(uploadedFiles);
          return res.status(409).json({
            error: `Stock changed for "${existing.title}". Please refresh and try again.`,
          });
        }

        decrementedManuals.push({
          manualId: updatedManual._id,
          quantity: reqItem.quantity,
        });

        orderManuals.push({
          manualId: updatedManual._id,
          title: updatedManual.title,
          subjectCode: updatedManual.subjectCode,
          price: updatedManual.price,
          quantity: reqItem.quantity,
        });
      }
    }

    const pricing = calculatePrice({
      pageCount: totalPages,
      printType: uploadedFiles.length > 0 ? printType : 'BW',
      sided: uploadedFiles.length > 0 ? sided : 'Single',
      spiralBinding: uploadedFiles.length > 0 ? spiralBinding : false,
      copies: uploadedFiles.length > 0 ? copies : 1,
      labManuals: orderManuals,
    });

    const { dateKey, tokenNumber } = await Counter.getNextToken();

    const order = await Order.create({
      tokenNumber,
      dateKey,
      studentName,
      rollNumber,
      files: processedFiles,
      totalPages,
      // Populate legacy summary fields safely for compatibility
      fileName: processedFiles[0]?.fileName || null,
      filePath: processedFiles[0]?.filePath || null,
      pageCount: totalPages,
      printType: uploadedFiles.length > 0 ? printType : 'BW',
      sided: uploadedFiles.length > 0 ? sided : 'Single',
      spiralBinding: uploadedFiles.length > 0 ? spiralBinding : false,
      copies: uploadedFiles.length > 0 ? copies : 1,
      labManuals: orderManuals,
      totalPrice: pricing.totalPrice,
      status: 'Queued',
    });

    const safeOrder = order.toObject();
    delete safeOrder.filePath;
    if (Array.isArray(safeOrder.files)) {
      safeOrder.files = safeOrder.files.map(({ filePath: _fp, ...rest }) => rest);
    }

    return res.status(201).json({
      order: safeOrder,
      pricing,
      pageCountSource,
    });
  } catch (err) {
    await rollbackStock(decrementedManuals);
    await safeUnlinkAll(uploadedFiles);
    console.error('Error creating order:', err);
    return res.status(500).json({ error: 'Failed to create order.' });
  }
});

// GET /api/orders/track/:query - Live student order tracking by tokenNumber or rollNumber
router.get('/track/:query', async (req, res) => {
  try {
    const rawQuery = decodeURIComponent(req.params.query || '').trim();
    if (!rawQuery) {
      return res.status(400).json({ error: 'Please enter a token number or roll number.' });
    }

    const normalizedToken = /^#?if-\d+$/i.test(rawQuery)
      ? `#${rawQuery.replace(/^#/, '').toUpperCase()}`
      : rawQuery;

    const tokenRegex = new RegExp(`^${escapeRegex(normalizedToken)}$`, 'i');
    const rollRegex = new RegExp(`^${escapeRegex(rawQuery)}$`, 'i');

    const orders = await Order.find({
      $or: [{ tokenNumber: tokenRegex }, { rollNumber: rollRegex }],
    })
      .select('-filePath -files.filePath')
      .sort({ createdAt: -1 })
      .lean();

    const queuedIds = orders.filter((o) => o.status === 'Queued');
    const queueAheadMap = new Map();

    if (queuedIds.length > 0) {
      const oldestQueued = await Order.find({ status: 'Queued' })
        .select('_id createdAt')
        .sort({ createdAt: 1 })
        .lean();
      oldestQueued.forEach((doc, idx) => {
        queueAheadMap.set(String(doc._id), idx + 1);
      });
    }

    const enrichedOrders = orders.map((order) => ({
      ...order,
      queuePosition:
        order.status === 'Queued' ? queueAheadMap.get(String(order._id)) || null : null,
    }));

    return res.json({
      query: rawQuery,
      orders: enrichedOrders,
    });
  } catch (err) {
    console.error('Error tracking order:', err);
    return res.status(500).json({ error: 'Failed to track order.' });
  }
});

// GET /api/orders/admin - Protected FIFO queue + daily stats
router.get('/admin', verifyShopkeeper, async (req, res) => {
  try {
    const statusFilter = String(req.query.status || '').trim();
    const query = {};

    if (statusFilter && statusFilter !== 'All') {
      if (!VALID_STATUSES.includes(statusFilter)) {
        return res.status(400).json({ error: 'Invalid status filter.' });
      }
      query.status = statusFilter;
    }

    const todayKey = getTodayDateKey();

    const [orders, todayOrders] = await Promise.all([
      Order.find(query).select('-filePath -files.filePath').sort({ createdAt: -1 }).lean(),
      Order.find({ dateKey: todayKey }).select('status totalPrice').lean(),
    ]);

    const statusCounts = {
      All: 0,
      Queued: 0,
      Printing: 0,
      Ready: 0,
      PickedUp: 0,
    };

    const allOrdersForCounts =
      statusFilter && statusFilter !== 'All'
        ? await Order.find({}).select('status').lean()
        : orders;

    statusCounts.All = allOrdersForCounts.length;
    for (const o of allOrdersForCounts) {
      if (statusCounts[o.status] !== undefined) {
        statusCounts[o.status] += 1;
      }
    }

    let pendingCount = 0;
    let totalRevenue = 0;
    for (const o of todayOrders) {
      if (o.status === 'Queued' || o.status === 'Printing') {
        pendingCount += 1;
      }
      totalRevenue += Number(o.totalPrice) || 0;
    }

    return res.json({
      orders,
      stats: {
        dateKey: todayKey,
        totalOrders: todayOrders.length,
        pendingCount,
        totalRevenue: Math.round((totalRevenue + Number.EPSILON) * 100) / 100,
      },
      counts: statusCounts,
    });
  } catch (err) {
    console.error('Error fetching admin orders:', err);
    return res.status(500).json({ error: 'Failed to load orders.' });
  }
});

// PATCH /api/orders/admin/:id/status - Protected status transition + auto multi-file cleanup on PickedUp
router.patch('/admin/:id/status', verifyShopkeeper, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}.`,
      });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    let filesDeletedCount = 0;
    if (status === 'PickedUp' && !order.fileDeleted) {
      const pathsToDelete = new Set();
      if (Array.isArray(order.files)) {
        for (const f of order.files) {
          if (f?.filePath) pathsToDelete.add(f.filePath);
        }
      }
      if (order.filePath) {
        pathsToDelete.add(order.filePath);
      }

      if (pathsToDelete.size > 0) {
        filesDeletedCount = await safeUnlinkAll(Array.from(pathsToDelete));
        if (filesDeletedCount === pathsToDelete.size) {
          order.fileDeleted = true;
        }
      }
    }

    order.status = status;
    await order.save();

    const responseOrder = order.toObject();
    delete responseOrder.filePath;
    if (Array.isArray(responseOrder.files)) {
      responseOrder.files = responseOrder.files.map(({ filePath: _fp, ...rest }) => rest);
    }

    return res.json({
      order: responseOrder,
      fileCleanedUp: filesDeletedCount > 0,
      filesDeletedCount,
    });
  } catch (err) {
    console.error('Error updating order status:', err);
    return res.status(500).json({ error: 'Failed to update order status.' });
  }
});

// GET /api/orders/admin/:id/download - Protected preview/download with ?fileIndex=0 support
router.get('/admin/:id/download', verifyShopkeeper, async (req, res) => {
  try {
    const { id } = req.params;
    const forceDownload = req.query.download === 'true' || req.query.download === '1';
    const rawIndex = req.query.fileIndex;
    const fileIndex = rawIndex === undefined ? 0 : Number.parseInt(rawIndex, 10);

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    if (!Number.isInteger(fileIndex) || fileIndex < 0) {
      return res.status(400).json({ error: 'Invalid fileIndex parameter.' });
    }

    const order = await Order.findById(id).lean();
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const hasMultiFiles = Array.isArray(order.files) && order.files.length > 0;
    let targetFile = null;

    if (hasMultiFiles) {
      if (fileIndex >= order.files.length) {
        return res.status(404).json({ error: 'Requested file index does not exist on this order.' });
      }
      targetFile = order.files[fileIndex];
    } else if (order.filePath && fileIndex === 0) {
      targetFile = {
        fileName: order.fileName || `${order.tokenNumber}.pdf`,
        filePath: order.filePath,
        fileType: inferMimeType(null, order.fileName || 'document.pdf'),
      };
    }

    if (!targetFile) {
      return res.status(404).json({
        error: 'This order contains only lab manuals (no files attached).',
      });
    }

    if (order.fileDeleted) {
      return res.status(410).json({
        error: 'These files were automatically deleted after the order was picked up.',
      });
    }

    const resolvedPath = resolveSafeUploadPath(targetFile.filePath);
    if (!resolvedPath) {
      return res.status(400).json({ error: 'Invalid stored file path.' });
    }

    try {
      await fs.promises.access(resolvedPath, fs.constants.R_OK);
    } catch (_err) {
      return res.status(404).json({ error: 'File is no longer available on disk.' });
    }

    const contentType = inferMimeType(targetFile.fileType, targetFile.fileName);
    const safeDownloadName = path
      .basename(targetFile.fileName || `${order.tokenNumber}-${fileIndex + 1}`)
      .replace(/["\r\n]/g, '');

    const disposition = forceDownload ? 'attachment' : 'inline';
    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${safeDownloadName}"`
    );

    return res.sendFile(resolvedPath);
  } catch (err) {
    console.error('Error serving uploaded file:', err);
    return res.status(500).json({ error: 'Failed to access uploaded file.' });
  }
});

module.exports = router;
