const mongoose = require('mongoose');

const labManualSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    subjectCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
    },
    semester: {
      type: String,
      default: '3rd Sem',
      trim: true,
      maxlength: 40,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    stock: {
      type: Number,
      default: 30,
      min: 0,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

labManualSchema.index({ semester: 1, subjectCode: 1 });

const LabManual = mongoose.model('LabManual', labManualSchema);

module.exports = LabManual;
