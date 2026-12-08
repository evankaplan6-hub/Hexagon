'use strict';
// Static file serving (src/static.js): content-hashed ETags, 304 Not Modified, gzip for text assets,
// split cache policies (open icons/manifest, vendored libs, authenticated app files), disk-change
// invalidation, traversal refusal, and server.js's auth boundary.
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const { etagMatches, makeStatic, MIME, COMPRESSIBLE } = require('../src/static');

let pass = 0, fail = 0;
const ok = (name, cond, got) => {
  if (cond) { pass++; return; }
  fail++;
  console.log(`  FAIL  ${name}${got === undefined ? '' : `\n        got: ${JSON.stringify(got)}`}`);
};

// ---- etagMatches
ok('exact quoted ETag matches', etagMatches('"abc123"', '"abc123"'));
ok('weak ETag matches strong ETag for If-None-Match', etagMatches('W/"abc123"', '"abc123"'));
ok('comma-separated If-None-Match matches any entry', etagMatches('"old", "abc123", "other"', '"abc123"'));
ok('wildcard * matches', etagMatches('*', '"abc123"'));
ok('mismatched or missing header does not match', !etagMatches('"xyz"', '"abc123"') && !etagMatches('', '"abc123"') && !etagMatches(undefined, '"abc123"'));

// ---- HTTP behavior against a real temp folder
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hexagon-static-'));
const sibling = `${root}-secret`;
fs.mkdirSync(sibling, { recursive: true });
fs.writeFileSync(path.join(sibling, 'leak.txt'), 'secret');
fs.mkdirSync(path.join(root, 'vendor'), { recursive: true });
fs.writeFileSync(path.join(root, 'desk.js'), 'console.log("hello");\n'.repeat(120));
fs.writeFileSync(path.join(root, 'vendor', 'chart.js'), 'window.Chart = {};\n'.repeat(120));
fs.writeFileSync(path.join(root, 'favicon.svg'), '<svg></svg>');
fs.writeFileSync(path.join(root, 'icon.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

const serve = makeStatic(root);

function get(url, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: url, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

let port = 0;
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const open = u.pathname === '/favicon.svg';
  serve(req, res, u.pathname, { open });
});

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;

  // 1. Authenticated app asset: private, no-cache + strong ETag + gzip
  const r1 = await get('/desk.js', { 'accept-encoding': 'gzip' });
  ok('authenticated JS answers 200 with private, no-cache and gzip', r1.status === 200
    && r1.headers['cache-control'] === 'private, no-cache'
    && r1.headers['content-encoding'] === 'gzip'
    && /accept-encoding/i.test(r1.headers.vary || '')
    && /^"[0-9a-f]+-gz"$/.test(r1.headers.etag || ''), r1.headers);
  ok('gzipped body decompresses to the file bytes', zlib.gunzipSync(r1.body).toString('utf8') === fs.readFileSync(path.join(root, 'desk.js'), 'utf8'));

  // 2. Identity representation carries its own ETag without -gz
  const rRaw = await get('/desk.js', { 'accept-encoding': 'identity' });
  ok('identity response has no content-encoding and distinct ETag', rRaw.status === 200
    && !rRaw.headers['content-encoding']
    && /^"[0-9a-f]+"$/.test(rRaw.headers.etag || '')
    && rRaw.headers.etag !== r1.headers.etag
    && rRaw.body.toString('utf8') === fs.readFileSync(path.join(root, 'desk.js'), 'utf8'), rRaw.headers);

  // 3. Conditional GET returns 304 with empty body
  const r304 = await get('/desk.js', { 'accept-encoding': 'gzip', 'if-none-match': r1.headers.etag });
  ok('matching If-None-Match answers 304 with empty body and same ETag', r304.status === 304
    && r304.body.length === 0
    && r304.headers.etag === r1.headers.etag
    && r304.headers['cache-control'] === 'private, no-cache', { status: r304.status, len: r304.body.length, headers: r304.headers });

  // 4. Stale ETag returns 200 with full body
  const rStale = await get('/desk.js', { 'accept-encoding': 'gzip', 'if-none-match': '"0000000000000000-gz"' });
  ok('stale If-None-Match answers 200 with body', rStale.status === 200 && rStale.body.length > 0);

  // 5. File edit on disk updates ETag immediately
  const updated = 'console.log("updated!");\n'.repeat(120);
  fs.writeFileSync(path.join(root, 'desk.js'), updated);
  const rNew = await get('/desk.js', { 'accept-encoding': 'gzip', 'if-none-match': r1.headers.etag });
  ok('edited file invalidates cache and answers 200 with new ETag and content', rNew.status === 200
    && rNew.headers.etag !== r1.headers.etag
    && zlib.gunzipSync(rNew.body).toString('utf8') === updated, { status: rNew.status, old: r1.headers.etag, now: rNew.headers.etag });

  // 6. Vendored asset gets 24h private cache + ETag
  const rVend = await get('/vendor/chart.js', { 'accept-encoding': 'gzip' });
  ok('vendored asset answers with private, max-age=86400 and gzip', rVend.status === 200
    && rVend.headers['cache-control'] === 'private, max-age=86400'
    && rVend.headers['content-encoding'] === 'gzip'
    && /^"[0-9a-f]+-gz"$/.test(rVend.headers.etag || ''), rVend.headers);

  // 7. Open file gets public, max-age=3600 + ETag + 304
  const rOpen = await get('/favicon.svg', { 'accept-encoding': 'gzip' });
  ok('open file answers public, max-age=3600 and ETag (small file not gzipped)', rOpen.status === 200
    && rOpen.headers['cache-control'] === 'public, max-age=3600'
    && !rOpen.headers['content-encoding']
    && /^"[0-9a-f]+"$/.test(rOpen.headers.etag || ''), rOpen.headers);
  const rOpen304 = await get('/favicon.svg', { 'if-none-match': rOpen.headers.etag });
  ok('open file revalidates with 304', rOpen304.status === 304 && rOpen304.body.length === 0);

  // 8. Binary PNG is never gzipped
  const rPng = await get('/icon.png', { 'accept-encoding': 'gzip' });
  ok('binary PNG is served raw without gzip', rPng.status === 200
    && rPng.headers['content-type'] === 'image/png'
    && !rPng.headers['content-encoding'], rPng.headers);

  // 9. HEAD returns 200 with content-length and empty body
  const rHead = await get('/desk.js', { 'accept-encoding': 'gzip' }, 'HEAD');
  ok('HEAD answers 200 with content-length and empty body', rHead.status === 200
    && Number(rHead.headers['content-length']) > 0
    && rHead.body.length === 0, { status: rHead.status, cl: rHead.headers['content-length'], len: rHead.body.length });

  // 10. Security: traversal, sibling-prefix, directory, missing
  const rTrav = await get('/../package.json');
  const rSib = await get(`/../${path.basename(sibling)}/leak.txt`);
  const rDir = await get('/vendor');
  const rMiss = await get('/does-not-exist.js');
  ok('traversal, sibling-prefix, directory and missing paths answer 404',
    rTrav.status === 404 && rSib.status === 404 && rDir.status === 404 && rMiss.status === 404,
    [rTrav.status, rSib.status, rDir.status, rMiss.status]);

  // 11. server.js wiring pin: OPEN_FILES before authed, serveStatic for both open and authenticated files
  const srv = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  const openAt = srv.indexOf('if (OPEN_FILES.has(p))');
  const authAt = srv.indexOf('if (!authed(req, who))');
  const staticAt = srv.indexOf('serveStatic(req, res, rel)');
  ok('server.js wires serveStatic for OPEN_FILES before authed and authenticated files after authed',
    openAt > 0 && authAt > openAt && staticAt > authAt
    && /serveStatic\(req, res, p, \{ open: true \}\)/.test(srv)
    && MIME['.js'] === 'text/javascript' && COMPRESSIBLE.has('.js'),
    { openAt, authAt, staticAt });

  server.close();
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(sibling, { recursive: true, force: true });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  server.close();
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(sibling, { recursive: true, force: true });
  process.exit(1);
});
