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

async function redisCommand(redis, args) {
  const res = await fetch(redis.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${redis.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) {
    throw new Error(`Redis command ${args[0]} failed with status ${res.status}`);
  }
  const payload = await res.json();
  return payload ? payload.result : null;
}

function safeParseJson(val) {
  let out = val;
  for (let i = 0; i < 2 && typeof out === 'string'; i++) {
    try {
      out = JSON.parse(out);
    } catch {
      break;
    }
  }
  return out;
}

async function readState(workspace) {
  const key = `acru:state:${sanitizeWorkspace(workspace)}`;
  const redis = getRedisConfig();

  if (redis) {
    const raw = await redisCommand(redis, ['GET', key]);
    if (raw == null) return null;
    return safeParseJson(raw);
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
    await redisCommand(redis, ['SET', key, serialized]);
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
    const raw = await redisCommand(redis, ['GET', key]);
    if (raw == null) return null;
    return safeParseJson(raw);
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
    await redisCommand(redis, ['SET', key, JSON.stringify(user)]);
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
