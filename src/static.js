'use strict';
// Static file serving for public/: content-hashed ETags, 304 Not Modified, gzip for text assets,
// and split cache policies so phones stop re-downloading ~380 KB of JS/CSS on every Home Screen
// open while still picking up every deploy immediately.
//
// Cache policies:
//   open files (icons, manifest, before login)   public, max-age=3600 + ETag
//   vendored libraries (/vendor/*)               private, max-age=86400 + ETag
//   authenticated app files (desk.*, index.*)    private, no-cache + ETag (revalidates through authed() -> 304)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { takesGzip } = require('./sse');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest']);
const MIN_GZIP_BYTES = 1024;

// RFC 9110 weak comparison for If-None-Match: accepts exact quoted tags, weak W/ prefixes, comma lists, and *.
function etagMatches(header, etag) {
  if (!header || !etag) return false;
  const raw = String(header).trim();
  if (raw === '*') return true;
  const norm = (t) => t.trim().replace(/^W\//i, '');
  const want = norm(etag);
  return raw.split(',').some((part) => norm(part) === want);
}

function makeStatic(rootDir) {
  const root = path.resolve(rootDir);
  const rootPrefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  const cache = new Map();

  function load(file, ext) {
    let st;
    try { st = fs.statSync(file); } catch { return null; }
    if (!st.isFile()) return null;
    const hit = cache.get(file);
    if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit;
    let body;
    try { body = fs.readFileSync(file); } catch { return null; }
    const hash = crypto.createHash('sha256').update(body).digest('hex').slice(0, 16);
    const compressible = COMPRESSIBLE.has(ext);
    const gz = compressible && body.length >= MIN_GZIP_BYTES ? zlib.gzipSync(body, { level: 6 }) : null;
    const entry = {
      mtimeMs: st.mtimeMs,
      size: st.size,
      body,
      gz,
      compressible,
      etag: `"${hash}"`,
      etagGz: gz ? `"${hash}-gz"` : null,
    };
    cache.set(file, entry);
    return entry;
  }

  return function serveStatic(req, res, relPath, { open = false } = {}) {
    const clean = path.posix.normalize(`/${String(relPath || '')}`);
    const file = path.resolve(root, `.${clean}`);
    if (file !== root && !file.startsWith(rootPrefix)) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const entry = load(file, ext);
    if (!entry) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    const useGz = !!(entry.gz && takesGzip(req));
    const etag = useGz ? entry.etagGz : entry.etag;
    const cacheControl = open ? 'public, max-age=3600' : clean.startsWith('/vendor/') ? 'private, max-age=86400' : 'private, no-cache';
    const headers = { 'cache-control': cacheControl, etag };
    if (entry.compressible) headers.vary = 'accept-encoding';

    if ((req.method === 'GET' || req.method === 'HEAD') && etagMatches(req.headers && req.headers['if-none-match'], etag)) {
      res.writeHead(304, headers);
      res.end();
      return;
    }
    const payload = useGz ? entry.gz : entry.body;
    headers['content-type'] = MIME[ext] || 'application/octet-stream';
    headers['content-length'] = String(payload.length);
    if (useGz) headers['content-encoding'] = 'gzip';
    res.writeHead(200, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    res.end(payload);
  };
}

module.exports = { makeStatic, etagMatches, MIME, COMPRESSIBLE, MIN_GZIP_BYTES };
