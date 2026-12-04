const app = require('../server');
module.exports = (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api' && u.searchParams.has('__p')) {
    const p = u.searchParams.get('__p');
    u.searchParams.delete('__p');
    req.url = '/' + p + u.search;
  } else if (u.pathname.startsWith('/api/')) {
    req.url = u.pathname.slice(4) + u.search;
  }
  return app(req, res);
};
