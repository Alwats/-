function ensureAuthenticated(req, res, next) {
  if (!req.currentUser) {
    return res.redirect('/admin/login');
  }
  return next();
}

function ensureAdmin(req, res, next) {
  if (!req.currentUser || req.currentUser.role !== 'admin') {
    req.flash('error', '普通用户不能访问博客后台');
    return res.redirect('/');
  }
  return next();
}

function isAdmin(req) {
  return Boolean(req.currentUser && req.currentUser.role === 'admin');
}

function canManageArticle(req, article) {
  if (!req.currentUser || !article) return false;
  if (isAdmin(req)) return true;
  const authorId = article.author && article.author._id ? article.author._id : article.author;
  return String(authorId) === String(req.currentUser._id);
}

module.exports = {
  ensureAuthenticated,
  ensureAdmin,
  isAdmin,
  canManageArticle
};
