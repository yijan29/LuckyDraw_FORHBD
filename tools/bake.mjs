/* 重新製作 assets/ 圖片：node tools/bake.mjs，再用瀏覽器開 http://127.0.0.1:5179/tools/bake.html */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp' };
http.createServer((q, s) => {
  const name = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (q.method === 'POST' && /^\/save\/[a-z-]+\.webp$/.test(name)) {
    const b = []; q.on('data', d => b.push(d)); q.on('end', () => { fs.writeFileSync(path.join(root, 'assets', name.slice(6)), Buffer.concat(b)); s.end('ok'); });
    return;
  }
  const f = path.join(root, name);
  if (!f.startsWith(root + path.sep) || !type[path.extname(f)] || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
  s.setHeader('content-type', type[path.extname(f)] + ';charset=utf-8'); s.setHeader('cache-control', 'no-store'); fs.createReadStream(f).pipe(s);
}).listen(5179, '127.0.0.1');
