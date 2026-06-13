const crypto = require('crypto');
const path = require('path');
const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const mongoose = require('mongoose');
const User = require('../models/User');
const Article = require('../models/Article');
const Comment = require('../models/Comment');
const { ensureAuthenticated } = require('../middleware/auth');
const { escapeRegExp, excerpt } = require('../utils/viewHelpers');

const router = express.Router();

const upload = multer({
  storage: multer.diskStorage({
    destination(req, file, callback) {
      callback(null, path.join(__dirname, '..', '..', 'public', 'uploads'));
    },
    filename(req, file, callback) {
      const ext = path.extname(file.originalname).toLowerCase();
      callback(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    }
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    if (!file.mimetype.startsWith('image/')) {
      return callback(new Error('文章封面只能上传图片文件'));
    }
    return callback(null, true);
  }
});

function handlePublishUpload(req, res, next) {
  upload.single('cover')(req, res, (error) => {
    if (!error) return next();
    req.flash('error', error.message);
    return res.redirect('/publish');
  });
}

router.get('/publish', ensureAuthenticated, (req, res) => {
  res.render('site/publish', {
    title: '发布文章'
  });
});

router.post('/publish', ensureAuthenticated, handlePublishUpload, async (req, res, next) => {
  try {
    const title = (req.body.title || '').trim();
    const category = (req.body.category || '').trim() || '默认分类';
    const summary = (req.body.summary || '').trim();
    const content = (req.body.content || '').trim();

    if (!title || !content) {
      req.flash('error', '标题和内容不能为空');
      return res.redirect('/publish');
    }

    await Article.create({
      title,
      author: req.currentUser._id,
      publishDate: new Date(),
      category,
      cover: req.file ? `/uploads/${req.file.filename}` : '',
      summary: summary || excerpt(content, 160),
      content,
      status: 'published'
    });

    req.flash('success', '文章发布成功');
    return res.redirect('/');
  } catch (error) {
    return next(error);
  }
});

router.get('/account/password', ensureAuthenticated, (req, res) => {
  res.render('site/password', {
    title: '修改密码'
  });
});

router.post('/account/password', ensureAuthenticated, async (req, res, next) => {
  try {
    const oldPassword = req.body.oldPassword || '';
    const newPassword = req.body.newPassword || '';
    const confirmPassword = req.body.confirmPassword || '';

    if (!oldPassword || !newPassword || !confirmPassword) {
      req.flash('error', '请完整填写密码信息');
      return res.redirect('/account/password');
    }

    if (newPassword !== confirmPassword) {
      req.flash('error', '两次输入的新密码不一致');
      return res.redirect('/account/password');
    }

    const user = await User.findById(req.currentUser._id);
    const matched = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!matched) {
      req.flash('error', '原密码错误');
      return res.redirect('/account/password');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    return req.session.destroy(() => {
      res.redirect('/admin/login?passwordChanged=1');
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const keyword = (req.query.keyword || '').trim();
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const pageSize = 6;
    const filter = { status: 'published' };

    if (keyword) {
      const pattern = new RegExp(escapeRegExp(keyword), 'i');
      filter.$or = [{ title: pattern }, { summary: pattern }, { content: pattern }, { category: pattern }];
    }

    const [articles, total, latest] = await Promise.all([
      Article.find(filter)
        .populate('author', 'username')
        .sort({ publishDate: -1, createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Article.countDocuments(filter),
      Article.find({ status: 'published' }).sort({ publishDate: -1, createdAt: -1 }).limit(6).lean()
    ]);

    res.render('site/index', {
      title: '博客首页',
      articles,
      latest,
      keyword,
      page,
      pages: Math.max(Math.ceil(total / pageSize), 1)
    });
  } catch (error) {
    next(error);
  }
});

router.get('/article/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return next();

    const [article, latest] = await Promise.all([
      Article.findOne({ _id: req.params.id, status: 'published' }).populate('author', 'username').lean(),
      Article.find({ status: 'published' }).sort({ publishDate: -1, createdAt: -1 }).limit(6).lean()
    ]);

    if (!article) return next();

    const comments = await Comment.find({ article: article._id, status: 'published' })
      .sort({ createdAt: -1 })
      .lean();

    res.render('site/article', {
      title: article.title,
      article,
      comments,
      latest
    });
  } catch (error) {
    next(error);
  }
});

router.post('/article/:id/comments', ensureAuthenticated, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return next();

    const article = await Article.findOne({ _id: req.params.id, status: 'published' }).lean();
    if (!article) return next();

    const content = (req.body.content || '').trim();

    if (!content) {
      req.flash('error', '评论内容不能为空');
      return res.redirect(`/article/${article._id}#comment-form`);
    }

    await Comment.create({
      article: article._id,
      nickname: req.currentUser.username,
      email: req.currentUser.email,
      content,
      ip: req.ip
    });

    req.flash('success', '评论发布成功');
    return res.redirect(`/article/${article._id}#comments`);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
