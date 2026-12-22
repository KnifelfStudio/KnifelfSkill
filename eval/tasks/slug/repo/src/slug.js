// 把文章标题转成 URL 里用的 slug。
function slugify(title) {
  return title.toLowerCase().replace(/[^a-z0-9]/g, '-');
}

module.exports = { slugify };
