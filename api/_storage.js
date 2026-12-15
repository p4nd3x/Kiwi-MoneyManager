/**
 * api/_storage.js — Zero-dependency storage adapter for Vercel Serverless Functions.
 * Supports:
 *  1. Vercel KV / Upstash Redis REST API (KV_REST_API_URL + KV_REST_API_TOKEN or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN)
 *  2. Local filesystem (./data/*.json) when running via `node server.js`
 *  3. Ephemeral /tmp fallback on Vercel if Redis/KV is not yet linked
 */

const fs = require('fs');
const path = require('path');

function sanitizeWorkspace(raw) {
  const cleaned = String(raw || 'default').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned || 'default';
}

function getRedisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    return { url: url.replace(/\/$/, ''), token };
  }
  return null;
}

function getFilePath(workspace) {
  const isVercel = Boolean(process.env.VERCEL);
  const baseDir = isVercel ? '/tmp/acru-happymoney' : path.join(process.cwd(), 'data');
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  return path.join(baseDir, `db-${sanitizeWorkspace(workspace)}.json`);
}

function getStorageMode() {
  if (getRedisConfig()) return 'vercel-kv';
  if (process.env.VERCEL) return 'ephemeral-tmp';
  return 'local-file';
}

async function readState(workspace) {
  const key = `acru:state:${sanitizeWorkspace(workspace)}`;
  const redis = getRedisConfig();

  if (redis) {
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${redis.token}` },
    });
    if (!res.ok) {
      throw new Error(`Redis GET failed with status ${res.status}`);
    }
    const payload = await res.json();
    if (!payload || payload.result == null) return null;
    return typeof payload.result === 'string' ? JSON.parse(payload.result) : payload.result;
  }

  const filePath = getFilePath(workspace);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

async function writeState(workspace, stateObj) {
  const key = `acru:state:${sanitizeWorkspace(workspace)}`;
  const redis = getRedisConfig();
  const serialized = JSON.stringify({
    ...stateObj,
    _updatedAt: new Date().toISOString(),
  });

  if (redis) {
    const res = await fetch(`${redis.url}/set/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(serialized),
    });
    if (!res.ok) {
      throw new Error(`Redis SET failed with status ${res.status}`);
    }
    return { ok: true, mode: 'vercel-kv' };
  }

  const filePath = getFilePath(workspace);
  fs.writeFileSync(filePath, serialized, 'utf8');
  return { ok: true, mode: getStorageMode() };
}

async function readUser(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;
  const key = `acru:user:${normalized}`;
  const redis = getRedisConfig();

  if (redis) {
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${redis.token}` },
    });
    if (!res.ok) throw new Error(`Redis GET user failed (${res.status})`);
    const payload = await res.json();
    if (!payload || payload.result == null) return null;
    return typeof payload.result === 'string' ? JSON.parse(payload.result) : payload.result;
  }

  const isVercel = Boolean(process.env.VERCEL);
  const baseDir = isVercel ? '/tmp/acru-happymoney' : path.join(process.cwd(), 'data');
  const usersFile = path.join(baseDir, 'users.json');
  if (!fs.existsSync(usersFile)) return null;
  const users = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
  return users[normalized] || null;
}

async function writeUser(user) {
  const normalized = String(user.email || '').trim().toLowerCase();
  const key = `acru:user:${normalized}`;
  const redis = getRedisConfig();

  if (redis) {
    const res = await fetch(`${redis.url}/set/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(user)),
    });
    if (!res.ok) throw new Error(`Redis SET user failed (${res.status})`);
    return true;
  }

  const isVercel = Boolean(process.env.VERCEL);
  const baseDir = isVercel ? '/tmp/acru-happymoney' : path.join(process.cwd(), 'data');
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
  const usersFile = path.join(baseDir, 'users.json');
  const users = fs.existsSync(usersFile) ? JSON.parse(fs.readFileSync(usersFile, 'utf8')) : {};
  users[normalized] = user;
  fs.writeFileSync(usersFile, JSON.stringify(users, null, 2), 'utf8');
  return true;
}

module.exports = {
  sanitizeWorkspace,
  getStorageMode,
  readState,
  writeState,
  readUser,
  writeUser,
};
