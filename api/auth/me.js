const { getSessionUser } = require('../_auth');
const { getStorageMode } = require('../_storage');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  const user = getSessionUser(req);
  res.statusCode = 200;
  return res.end(
    JSON.stringify({
      ok: true,
      user,
      storage: getStorageMode(),
    })
  );
};
