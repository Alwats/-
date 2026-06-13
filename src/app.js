require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const connectDB = require('./config/db');
const User = require('./models/User');
const viewHelpers = require('./utils/viewHelpers');
const adminRoutes = require('./routes/admin');
const siteRoutes = require('./routes/site');

const app = express();

app.set('views', path.join(__dirname, '..', 'views'));
app.set('view engine', 'ejs');

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'blog-management-system-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax'
    }
  })
);

app.use(async (req, res, next) => {
  req.flash = (type, message) => {
    req.session.flash = { type, message };
  };

  res.locals.flash = req.session.flash || null;
  delete req.session.flash;

  Object.assign(res.locals, viewHelpers);
  res.locals.currentUser = null;

  if (!req.session.userId) return next();

  try {
    const user = await User.findById(req.session.userId).select('-passwordHash').lean();
    if (!user) {
      req.session.destroy(() => {});
      return next();
    }
    req.currentUser = user;
    res.locals.currentUser = user;
    return next();
  } catch (error) {
    return next(error);
  }
});

app.use('/', siteRoutes);
app.use('/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).render('site/404', { title: '页面不存在' });
});

app.use((error, req, res, next) => {
  console.error(error);
  const status = error.status || 500;
  res.status(status).render('site/error', {
    title: '系统错误',
    message: status === 500 ? '服务器暂时无法处理请求' : error.message
  });
});

async function start() {
  try {
    await connectDB();
    const port = process.env.PORT || 3000;
    app.listen(port, () => {
      console.log(`Blog system running at http://localhost:${port}`);
    });
  } catch (error) {
    console.error('MongoDB 连接失败，请检查 MongoDB 是否已启动或 MONGODB_URI 是否正确。');
    console.error(error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

module.exports = app;
