const mongoose = require('mongoose');

const shopStatusSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    noticeMessage: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
  },
  { timestamps: true }
);

shopStatusSchema.statics.getStatus = async function getStatus() {
  let doc = await this.findOne({ key: 'default' }).lean();
  if (!doc) {
    doc = await this.create({
      key: 'default',
      isOpen: true,
      noticeMessage: '',
    });
    return {
      isOpen: doc.isOpen,
      noticeMessage: doc.noticeMessage,
    };
  }
  return {
    isOpen: doc.isOpen,
    noticeMessage: doc.noticeMessage || '',
  };
};

const ShopStatus = mongoose.model('ShopStatus', shopStatusSchema);

module.exports = ShopStatus;
