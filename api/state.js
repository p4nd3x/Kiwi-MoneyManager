const { readState, writeState, getStorageMode } = require('./_storage');
const { getSessionUser, parseJsonBody } = require('./_auth');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  const user = getSessionUser(req);
  if (!user) {
    res.statusCode = 401;
    return res.end(JSON.stringify({ ok: false, error: 'Authentication required' }));
  }

  // Strictly isolate every client's ledger by their authenticated user ID
  const ownerKey = user.id;

  try {
    if (req.method === 'GET') {
      const state = await readState(ownerKey);
      res.statusCode = 200;
      return res.end(
        JSON.stringify({
          ok: true,
          userId: ownerKey,
          storage: getStorageMode(),
          state,
        })
      );
    }

    if (req.method === 'PUT') {
      const body = await parseJsonBody(req);
      if (!body || typeof body !== 'object' || !Array.isArray(body.transactions)) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ ok: false, error: 'Invalid state payload' }));
      }
      const result = await writeState(ownerKey, body);
      res.statusCode = 200;
      return res.end(
        JSON.stringify({
          ok: true,
          userId: ownerKey,
          storage: result.mode,
          updatedAt: new Date().toISOString(),
        })
      );
    }

    res.statusCode = 405;
    return res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
  } catch (err) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: err.message || 'Server error' }));
  }
};
