const { readUser } = require('../_storage');
const { verifyPassword, setSessionCookie, parseJsonBody } = require('../_auth');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    return res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
  }

  try {
    const body = await parseJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ ok: false, error: 'Email and password are required.' }));
    }

    const user = await readUser(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.statusCode = 401;
      return res.end(JSON.stringify({ ok: false, error: 'Invalid email or password.' }));
    }

    setSessionCookie(res, user);
    res.statusCode = 200;
    return res.end(
      JSON.stringify({
        ok: true,
        user: { id: user.id, name: user.name, email: user.email },
      })
    );
  } catch (err) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: err.message || 'Login failed' }));
  }
};
