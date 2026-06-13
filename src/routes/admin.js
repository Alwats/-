const crypto = require('crypto');
const path = require('path');
const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const mongoose = require('mongoose');
const User = require('../models/User');
const Article = require('../models/Article');
const Comment = require('../models/Comment');
const { ensureAuthenticated, ensureAdmin, isAdmin, canManageArticle } = require('../middleware/auth');
const { excerpt } = require('../utils/viewHelpers');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', '..', 'public', 'uploads');
const storage = multer.diskStorage({
  destination(req, file, callback) {
    callback(null, uploadDir);
  },
  filename(req, file, callback) {
    const ext = path.extname(file.originalname).toLowerCase();
    callback(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    if (!file.mimetype.startsWith('image/')) {
      return callback(new Error('文章封面只能上传图片文件'));
    }
    return callback(null, true);
  }
});

function handleUpload(req, res, next) {
  upload.single('cover')(req, res, (error) => {
    if (!error) return next();
    req.flash('error', error.message);
    const id = req.body && req.body.id ? `?id=${req.body.id}` : '';
    return res.redirect(`/admin/article-edit${id}`);
  });
}

function articleOwnerFilter(req) {
  return isAdmin(req) ? {} : { author: req.currentUser._id };
}

async function assertUniqueUser(username, email, excludeId) {
  const query = {
    $or: [{ username }, { email }]
  };
  if (excludeId) query._id = { $ne: excludeId };
  return User.findOne(query).lean();
}

router.get('/login', (req, res) => {
  if (req.currentUser) {
    return res.redirect(req.currentUser.role === 'admin' ? '/admin/user' : '/');
  }
  return res.render('admin/login', {
    title: '登录',
    form: {},
    error: null,
    success: req.query.passwordChanged ? '密码修改成功，请使用新密码登录' : null
  });
});

router.post('/login', async (req, res, next) => {
  try {
    const account = (req.body.account || '').trim();
    const password = req.body.password || '';
    const remember = Boolean(req.body.remember);

    if (!account || !password) {
      return res.status(400).render('admin/login', {
        title: '登录',
        form: { account, remember },
        error: '请输入邮箱/用户名和密码',
        success: null
      });
    }

    const user = await User.findOne({
      $or: [{ email: account.toLowerCase() }, { username: account }]
    });

    if (!user || user.status !== 'active') {
      return res.status(401).render('admin/login', {
        title: '登录',
        form: { account, remember },
        error: '用户不存在或已被禁用',
        success: null
      });
    }

    const matched = await bcrypt.compare(password, user.passwordHash);
    if (!matched) {
      return res.status(401).render('admin/login', {
        title: '登录',
        form: { account, remember },
        error: '密码错误',
        success: null
      });
    }

    req.session.userId = user._id;
    req.session.cookie.maxAge = remember ? 7 * 24 * 60 * 60 * 1000 : null;
    return res.redirect(user.role === 'admin' ? '/admin/user' : '/');
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/admin/login');
  });
});

router.use(ensureAuthenticated);
router.use(ensureAdmin);

router.get('/', (req, res) => {
  res.redirect('/admin/user');
});

router.get('/user', async (req, res, next) => {
  try {
    const filter = isAdmin(req) ? {} : { _id: req.currentUser._id };
    const users = await User.find(filter).sort({ createdAt: 1 }).lean();
    res.render('admin/users', {
      title: '用户管理',
      active: 'user',
      users
    });
  } catch (error) {
    next(error);
  }
});

router.get('/user-edit', async (req, res, next) => {
  try {
    const id = req.query.id;
    let user = null;

    if (id) {
      if (!mongoose.Types.ObjectId.isValid(id)) return res.redirect('/admin/user');
      user = await User.findById(id).lean();
      if (!user) {
        req.flash('error', '用户不存在');
        return res.redirect('/admin/user');
      }
      if (!isAdmin(req) && String(user._id) !== String(req.currentUser._id)) {
        req.flash('error', '不能编辑其他用户');
        return res.redirect('/admin/user');
      }
    } else if (!isAdmin(req)) {
      req.flash('error', '只有管理员可以新增用户');
      return res.redirect('/admin/user');
    }

    return res.render('admin/user-form', {
      title: user ? '编辑用户' : '新增用户',
      active: 'user',
      user
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/user-edit', async (req, res, next) => {
  try {
    const id = req.body.id;
    const username = (req.body.username || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    const role = req.body.role === 'admin' ? 'admin' : 'user';
    const status = req.body.status === 'disabled' ? 'disabled' : 'active';

    if (!username || !email || (!id && !password)) {
      req.flash('error', '用户名、邮箱和密码不能为空');
      return res.redirect(`/admin/user-edit${id ? `?id=${id}` : ''}`);
    }

    const existed = await assertUniqueUser(username, email, id || null);
    if (existed) {
      req.flash('error', '用户名或邮箱已存在');
      return res.redirect(`/admin/user-edit${id ? `?id=${id}` : ''}`);
    }

    if (id) {
      const user = await User.findById(id);
      if (!user) {
        req.flash('error', '用户不存在');
        return res.redirect('/admin/user');
      }
      if (!isAdmin(req) && String(user._id) !== String(req.currentUser._id)) {
        req.flash('error', '不能修改其他用户');
        return res.redirect('/admin/user');
      }

      user.username = username;
      user.email = email;
      if (isAdmin(req)) {
        user.role = role;
        user.status = status;
      }
      if (password) user.passwordHash = await bcrypt.hash(password, 10);
      await user.save();
      req.flash('success', '用户信息修改成功');
    } else {
      await User.create({
        username,
        email,
        role,
        status,
        passwordHash: await bcrypt.hash(password, 10)
      });
      req.flash('success', '用户添加成功');
    }

    return res.redirect('/admin/user');
  } catch (error) {
    return next(error);
  }
});

router.post('/user-delete/:id', ensureAdmin, async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.currentUser._id)) {
      req.flash('error', '不能删除当前登录用户');
      return res.redirect('/admin/user');
    }

    await User.findByIdAndDelete(req.params.id);
    await Article.deleteMany({ author: req.params.id });
    req.flash('success', '用户删除成功');
    return res.redirect('/admin/user');
  } catch (error) {
    return next(error);
  }
});

router.get('/password', (req, res) => {
  res.render('admin/password', {
    title: '修改密码',
    active: 'password'
  });
});

router.post('/password', async (req, res, next) => {
  try {
    const oldPassword = req.body.oldPassword || '';
    const newPassword = req.body.newPassword || '';
    const confirmPassword = req.body.confirmPassword || '';

    if (!oldPassword || !newPassword || !confirmPassword) {
      req.flash('error', '请完整填写密码信息');
      return res.redirect('/admin/password');
    }

    if (newPassword !== confirmPassword) {
      req.flash('error', '两次输入的新密码不一致');
      return res.redirect('/admin/password');
    }

    const user = await User.findById(req.currentUser._id);
    const matched = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!matched) {
      req.flash('error', '原密码错误');
      return res.redirect('/admin/password');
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

router.get('/article', async (req, res, next) => {
  try {
    const keyword = (req.query.keyword || '').trim();
    const category = (req.query.category || '').trim();
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const pageSize = 10;
    const filter = articleOwnerFilter(req);

    if (keyword) filter.title = new RegExp(keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (category) filter.category = category;

    const [articles, total, categories] = await Promise.all([
      Article.find(filter)
        .populate('author', 'username')
        .sort({ publishDate: -1, createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Article.countDocuments(filter),
      Article.distinct('category', articleOwnerFilter(req))
    ]);

    res.render('admin/articles', {
      title: '文章管理',
      active: 'article',
      articles,
      categories,
      keyword,
      category,
      page,
      pages: Math.max(Math.ceil(total / pageSize), 1)
    });
  } catch (error) {
    next(error);
  }
});

router.get('/article-edit', async (req, res, next) => {
  try {
    const id = req.query.id;
    let article = null;

    if (id) {
      if (!mongoose.Types.ObjectId.isValid(id)) return res.redirect('/admin/article');
      article = await Article.findById(id).populate('author', 'username').lean();
      if (!article || !canManageArticle(req, article)) {
        req.flash('error', '文章不存在或无权编辑');
        return res.redirect('/admin/article');
      }
    }

    return res.render('admin/article-form', {
      title: article ? '编辑文章' : '发布新文章',
      active: 'article',
      article
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/article-edit', handleUpload, async (req, res, next) => {
  try {
    const id = req.body.id;
    const title = (req.body.title || '').trim();
    const category = (req.body.category || '').trim() || '默认分类';
    const publishDate = req.body.publishDate ? new Date(req.body.publishDate) : new Date();
    const summary = (req.body.summary || '').trim();
    const content = (req.body.content || '').trim();
    const status = req.body.status === 'draft' ? 'draft' : 'published';

    if (!title || !content) {
      req.flash('error', '标题和内容不能为空');
      return res.redirect(`/admin/article-edit${id ? `?id=${id}` : ''}`);
    }

    let article;
    if (id) {
      article = await Article.findById(id);
      if (!article || !canManageArticle(req, article)) {
        req.flash('error', '文章不存在或无权编辑');
        return res.redirect('/admin/article');
      }
    } else {
      article = new Article({ author: req.currentUser._id });
    }

    article.title = title;
    article.category = category;
    article.publishDate = publishDate;
    article.summary = summary || excerpt(content, 160);
    article.content = content;
    article.status = status;
    if (req.file) article.cover = `/uploads/${req.file.filename}`;

    await article.save();
    req.flash('success', id ? '文章修改成功' : '文章发布成功');
    return res.redirect('/admin/article');
  } catch (error) {
    return next(error);
  }
});

router.post('/article-delete/:id', async (req, res, next) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article || !canManageArticle(req, article)) {
      req.flash('error', '文章不存在或无权删除');
      return res.redirect('/admin/article');
    }

    await Comment.deleteMany({ article: article._id });
    await article.deleteOne();
    req.flash('success', '文章删除成功');
    return res.redirect('/admin/article');
  } catch (error) {
    return next(error);
  }
});

router.get('/comment', async (req, res, next) => {
  try {
    const filter = {};
    if (!isAdmin(req)) {
      const articles = await Article.find({ author: req.currentUser._id }).select('_id').lean();
      filter.article = { $in: articles.map((item) => item._id) };
    }

    const comments = await Comment.find(filter)
      .populate('article', 'title author')
      .sort({ createdAt: -1 })
      .lean();

    res.render('admin/comments', {
      title: '评论管理',
      active: 'comment',
      comments
    });
  } catch (error) {
    next(error);
  }
});

router.post('/comment-delete/:id', async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id).populate('article', 'author');
    if (!comment) {
      req.flash('error', '评论不存在');
      return res.redirect('/admin/comment');
    }

    if (!isAdmin(req) && (!comment.article || String(comment.article.author) !== String(req.currentUser._id))) {
      req.flash('error', '不能删除其他用户文章下的评论');
      return res.redirect('/admin/comment');
    }

    await comment.deleteOne();
    req.flash('success', '评论删除成功');
    return res.redirect('/admin/comment');
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
