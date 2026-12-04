const mongoose = require('mongoose');

const VALID_CATEGORIES = [
  'Print Quality / Smudge',
  'Wrong Page Count / Billing',
  'Lab Manual Defect',
  'Delayed Order',
  'Other',
];

const VALID_GRIEVANCE_STATUSES = ['Open', 'Resolved'];

const grievanceSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    tokenNumber: {
      type: String,
      default: '',
      trim: true,
      uppercase: true,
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
    },
    category: {
      type: String,
      enum: VALID_CATEGORIES,
      required: true,
      default: 'Other',
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: VALID_GRIEVANCE_STATUSES,
      default: 'Open',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

const Grievance = mongoose.model('Grievance', grievanceSchema);

module.exports = Grievance;
module.exports.VALID_CATEGORIES = VALID_CATEGORIES;
module.exports.VALID_GRIEVANCE_STATUSES = VALID_GRIEVANCE_STATUSES;
