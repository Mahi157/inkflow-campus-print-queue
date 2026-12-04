const mongoose = require('mongoose');

const VALID_STATUSES = ['Queued', 'Printing', 'Ready', 'PickedUp'];
const VALID_PRINT_TYPES = ['BW', 'Color'];
const VALID_SIDED = ['Single', 'Double'];

const orderFileSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      required: true,
      trim: true,
    },
    pageCount: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false }
);

const orderManualSchema = new mongoose.Schema(
  {
    manualId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LabManual',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    subjectCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    dateKey: {
      type: String,
      required: true,
      index: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    rollNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
      index: true,
    },
    files: {
      type: [orderFileSchema],
      default: [],
    },
    totalPages: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Legacy single-file fields kept optional for backward compatibility
    fileName: {
      type: String,
      default: null,
      trim: true,
    },
    filePath: {
      type: String,
      default: null,
    },
    fileDeleted: {
      type: Boolean,
      default: false,
    },
    pageCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    printType: {
      type: String,
      enum: VALID_PRINT_TYPES,
      default: 'BW',
    },
    sided: {
      type: String,
      enum: VALID_SIDED,
      default: 'Single',
    },
    spiralBinding: {
      type: Boolean,
      default: false,
    },
    copies: {
      type: Number,
      default: 1,
      min: 1,
      max: 200,
    },
    labManuals: {
      type: [orderManualSchema],
      default: [],
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: VALID_STATUSES,
      default: 'Queued',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.pre('validate', function validateFilesOrManuals(next) {
  const hasMultiFiles = Array.isArray(this.files) && this.files.length > 0;
  const hasLegacyFile = Boolean(this.fileName && this.filePath && this.pageCount > 0);
  const hasManuals = Array.isArray(this.labManuals) && this.labManuals.length > 0;

  if (!hasMultiFiles && !hasLegacyFile && !hasManuals) {
    this.invalidate(
      'files',
      'Order must include at least one PDF/image file or at least one lab manual.'
    );
  }
  next();
});

orderSchema.index({ dateKey: 1, tokenNumber: 1 }, { unique: true });

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;
module.exports.VALID_STATUSES = VALID_STATUSES;
module.exports.VALID_PRINT_TYPES = VALID_PRINT_TYPES;
module.exports.VALID_SIDED = VALID_SIDED;
