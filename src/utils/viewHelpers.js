function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
    .format(date)
    .replace(/\//g, '-');
}

function formatInputDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function stripHtml(value = '') {
  return String(value).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function excerpt(value = '', length = 120) {
  const text = stripHtml(value);
  return text.length > length ? `${text.slice(0, length)}...` : text;
}

function roleText(value) {
  return value === 'admin' ? '超级管理员' : '普通用户';
}

function statusText(value) {
  return value === 'active' ? '启用' : '禁用';
}

function articleStatusText(value) {
  return value === 'published' ? '已发布' : '草稿';
}

function escapeRegExp(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  formatDate,
  formatInputDate,
  stripHtml,
  excerpt,
  roleText,
  statusText,
  articleStatusText,
  escapeRegExp
};
