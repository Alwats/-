const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    article: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Article',
      required: true
    },
    nickname: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40
    },
    email: {
      type: String,
      trim: true,
      lowercase: true
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000
    },
    ip: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      enum: ['published', 'hidden'],
      default: 'published'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Comment', commentSchema);
