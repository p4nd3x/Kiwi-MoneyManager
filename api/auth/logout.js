const { clearSessionCookie } = require('../_auth');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  clearSessionCookie(res);
  res.statusCode = 200;
  return res.end(JSON.stringify({ ok: true }));
};
