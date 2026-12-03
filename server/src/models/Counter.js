const mongoose = require('mongoose');

function getTodayDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const counterSchema = new mongoose.Schema(
  {
    dateKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  { timestamps: true }
);

counterSchema.statics.getNextToken = async function getNextToken() {
  const dateKey = getTodayDateKey();
  const counter = await this.findOneAndUpdate(
    { dateKey },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const tokenNum = 100 + counter.seq;
  return {
    dateKey,
    seq: counter.seq,
    tokenNumber: `#IF-${tokenNum}`,
  };
};

const Counter = mongoose.model('Counter', counterSchema);

module.exports = Counter;
module.exports.getTodayDateKey = getTodayDateKey;
