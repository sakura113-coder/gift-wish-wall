const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'wishes.json');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]', 'utf8');
}

function readWishes() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeWishes(list) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJSON(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 1e6) req.destroy(); // 1MB 上限，防滥用
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = decodeURIComponent(url.pathname);

  // ---------- API ----------
  if (pathname.startsWith('/api/')) {
    try {
      // 列出所有愿望（不返回 ownerToken，并按时间倒序）
      if (pathname === '/api/wishes' && req.method === 'GET') {
        const list = readWishes()
          .map(({ ownerToken, ...rest }) => rest)
          .sort((a, b) => b.createdAt - a.createdAt);
        return sendJSON(res, 200, list);
      }

      // 新增愿望
      if (pathname === '/api/wishes' && req.method === 'POST') {
        const body = JSON.parse((await readBody(req)) || '{}');
        const name = String(body.name || '').trim().slice(0, 20);
        const avatar = String(body.avatar || '🎀').slice(0, 8);
        const content = String(body.content || '').trim().slice(0, 200);
        const link = String(body.link || '').trim().slice(0, 500);
        let ownerToken = String(body.ownerToken || '');
        if (!name) return sendJSON(res, 400, { error: '请填写昵称' });
        if (!content) return sendJSON(res, 400, { error: '愿望内容不能为空' });
        const wish = {
          id: crypto.randomUUID(),
          name,
          avatar,
          content,
          link: link || null,
          claimed: false,
          createdAt: Date.now(),
          ownerToken: ownerToken || crypto.randomUUID(),
        };
        const list = readWishes();
        list.push(wish);
        writeWishes(list);
        return sendJSON(res, 201, { id: wish.id, ownerToken: wish.ownerToken });
      }

      // 切换认领状态（仅标记已认领/取消，不记录是谁）
      const claimMatch = pathname.match(/^\/api\/wishes\/([^/]+)\/claim$/);
      if (claimMatch && req.method === 'POST') {
        const id = claimMatch[1];
        const list = readWishes();
        const w = list.find((x) => x.id === id);
        if (!w) return sendJSON(res, 404, { error: '愿望不存在或已被删除' });
        w.claimed = !w.claimed;
        writeWishes(list);
        return sendJSON(res, 200, { id: w.id, claimed: w.claimed });
      }

      // 删除愿望（需要 ownerToken 匹配）
      const delMatch = pathname.match(/^\/api\/wishes\/([^/]+)$/);
      if (delMatch && req.method === 'DELETE') {
        const id = delMatch[1];
        const body = JSON.parse((await readBody(req)) || '{}');
        const list = readWishes();
        const w = list.find((x) => x.id === id);
        if (!w) return sendJSON(res, 404, { error: '愿望不存在或已被删除' });
        if (w.ownerToken && body.ownerToken && w.ownerToken !== body.ownerToken) {
          return sendJSON(res, 403, { error: '只能删除自己许下的愿望哦' });
        }
        writeWishes(list.filter((x) => x.id !== id));
        return sendJSON(res, 200, { ok: true });
      }

      return sendJSON(res, 404, { error: '接口不存在' });
    } catch (e) {
      return sendJSON(res, 500, { error: '服务器开小差了，请稍后再试' });
    }
  }

  // ---------- 静态文件 ----------
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.normalize(path.join(PUBLIC, filePath));
  if (!filePath.startsWith(PUBLIC)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('页面走丢了~');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(buf);
  });
});

ensureStore();
server.listen(PORT, '0.0.0.0', () => {
  console.log(`💛 礼物许愿墙已启动: http://localhost:${PORT}`);
});
