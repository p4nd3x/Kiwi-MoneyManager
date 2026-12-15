const { getStorageMode } = require('./_storage');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      service: 'acru-happymoney-api',
      storage: getStorageMode(),
      timestamp: new Date().toISOString(),
    })
  );
};
