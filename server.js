import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  groupByCategory,
  groupByLanguage,
  loadAllLists,
  normalizeText,
  searchLists,
  toListSummary
} from './lib/lists.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const content = fs.readFileSync(filePath);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store'
  });
  res.end(content);
}

/**
 * Creates the HTTP server for Complete a Lista.
 * @param {{ listsDir?: string, publicDir?: string }} [options]
 */
export function createServer(options = {}) {
  const listsDir = options.listsDir || path.join(__dirname, 'data', 'lists');
  const publicDir = options.publicDir || path.join(__dirname, 'public');

  return http.createServer((req, res) => {
    try {
      if (!req.url) {
        sendJson(res, 400, { error: 'URL inválida.' });
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, { error: 'Método não permitido.' });
        return;
      }

      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = decodeURIComponent(url.pathname);

      // API routes
      if (pathname === '/api/lists') {
        const allLists = loadAllLists(listsDir);
        const q = url.searchParams.get('q') || '';
        const category = url.searchParams.get('category') || '';
        const lang = (url.searchParams.get('lang') || '').trim().toLowerCase();

        let filtered = q ? searchLists(allLists, q) : allLists;
        if (category) {
          const normCat = normalizeText(category);
          filtered = filtered.filter((list) => normalizeText(list.category) === normCat);
        }
        if (lang) {
          filtered = filtered.filter((list) => list.language === lang);
        }

        const summaries = filtered.map(toListSummary);
        sendJson(res, 200, {
          total: summaries.length,
          lists: summaries
        });
        return;
      }

      if (pathname.startsWith('/api/lists/')) {
        const slug = pathname.slice('/api/lists/'.length).replace(/\/+$/, '');
        if (!slug || slug.includes('/')) {
          sendJson(res, 404, { error: 'Lista não encontrada.' });
          return;
        }

        const allLists = loadAllLists(listsDir);
        const found = allLists.find((list) => list.slug === slug);
        if (!found) {
          sendJson(res, 404, { error: 'Lista não encontrada.' });
          return;
        }

        sendJson(res, 200, found);
        return;
      }

      if (pathname === '/api/categories') {
        const allLists = loadAllLists(listsDir);
        const q = url.searchParams.get('q') || '';
        const filtered = q ? searchLists(allLists, q) : allLists;
        const categories = groupByCategory(filtered.filter((list) => list.language === 'pt'));
        const languages = groupByLanguage(filtered);
        sendJson(res, 200, {
          totalCategories: categories.length,
          categories,
          totalLanguages: languages.length,
          languages
        });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'Endpoint não encontrado.' });
        return;
      }

      // Static files in public/
      const cleanPath = pathname === '/' ? '/index.html' : pathname;
      const candidatePath = path.resolve(publicDir, `.${cleanPath}`);
      if (
        candidatePath.startsWith(path.resolve(publicDir)) &&
        fs.existsSync(candidatePath) &&
        fs.statSync(candidatePath).isFile()
      ) {
        sendFile(res, candidatePath);
        return;
      }

      // SPA routes: /, /listas, /idiomas, /jogo/:slug
      const isSpaRoute =
        pathname === '/' ||
        pathname === '/listas' ||
        pathname === '/idiomas' ||
        /^\/jogo\/[^/]+\/?$/.test(pathname);

      if (isSpaRoute) {
        const indexPath = path.join(publicDir, 'index.html');
        if (fs.existsSync(indexPath)) {
          sendFile(res, indexPath);
          return;
        }
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Página não encontrada');
    } catch (error) {
      sendJson(res, 500, { error: 'Erro interno no servidor.', detail: error.message });
    }
  });
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const port = Number(process.env.PORT) || 3000;
  const server = createServer();
  server.listen(port, () => {
    console.log(`Complete a Lista rodando em http://localhost:${port}`);
  });
}
