const crypto = require('crypto');
const { readUser, writeUser } = require('../_storage');
const { hashPassword, setSessionCookie, parseJsonBody } = require('../_auth');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    return res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
  }

  try {
    const body = await parseJsonBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!name || name.length < 2) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ ok: false, error: 'Please enter your name (min 2 chars).' }));
    }
    if (!email || !email.includes('@')) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ ok: false, error: 'Please enter a valid email address.' }));
    }
    if (password.length < 6) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ ok: false, error: 'Password must be at least 6 characters.' }));
    }

    const existing = await readUser(email);
    if (existing) {
      res.statusCode = 409;
      return res.end(JSON.stringify({ ok: false, error: 'An account with this email already exists.' }));
    }

    const user = {
      id: 'usr_' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 16),
      name,
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    await writeUser(user);
    setSessionCookie(res, user);

    res.statusCode = 201;
    return res.end(
      JSON.stringify({
        ok: true,
        user: { id: user.id, name: user.name, email: user.email },
      })
    );
  } catch (err) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: err.message || 'Registration failed' }));
  }
};
