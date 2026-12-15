/**
 * server.js — Local Node.js dev server for ACRU · HappyMoney
 * Serves static assets and routes /api/* to the Vercel serverless functions.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const stateHandler = require('./api/state');
const healthHandler = require('./api/health');
const registerHandler = require('./api/auth/register');
const loginHandler = require('./api/auth/login');
const logoutHandler = require('./api/auth/logout');
const meHandler = require('./api/auth/me');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/health') return healthHandler(req, res);
  if (urlPath === '/api/state') return stateHandler(req, res);
  if (urlPath === '/api/auth/register') return registerHandler(req, res);
  if (urlPath === '/api/auth/login') return loginHandler(req, res);
  if (urlPath === '/api/auth/logout') return logoutHandler(req, res);
  if (urlPath === '/api/auth/me') return meHandler(req, res);

  let filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(ROOT)) {
    res.statusCode = 403;
    return res.end('Forbidden');
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(ROOT, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`ACRU HappyMoney running at http://localhost:${PORT}`);
});
