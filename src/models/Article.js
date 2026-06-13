const mongoose = require('mongoose');

const articleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    publishDate: {
      type: Date,
      default: Date.now
    },
    category: {
      type: String,
      trim: true,
      default: '默认分类'
    },
    cover: {
      type: String,
      default: ''
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 500
    },
    content: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ['published', 'draft'],
      default: 'published'
    }
  },
  { timestamps: true }
);

articleSchema.index({ title: 'text', summary: 'text', content: 'text' });

module.exports = mongoose.model('Article', articleSchema);
