import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { groupByCategory, groupByLanguage, loadAllLists, toListSummary } from '../lib/lists.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');
const DEFAULT_CLOUDFLARE_ANALYTICS_TOKEN = 'f1fcef5d88764252b19e6c233bd0fe08';

function resolveCloudflareAnalyticsToken(options = {}) {
  const raw =
    options.cloudflareAnalyticsToken !== undefined
      ? options.cloudflareAnalyticsToken
      : process.env.CLOUDFLARE_ANALYTICS_TOKEN || DEFAULT_CLOUDFLARE_ANALYTICS_TOKEN;
  const clean = String(raw || '').trim();
  if (!clean || clean === 'off' || clean === 'false') {
    return '';
  }
  return clean;
}

function buildCloudflareAnalyticsTag(token) {
  if (!token) return '';
  const beaconJson = JSON.stringify({ token }).replace(/'/g, '&#39;');
  return `  <!-- Cloudflare Web Analytics --><script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${beaconJson}'></script><!-- End Cloudflare Web Analytics -->\n`;
}

/**
 * Builds a static GitHub Pages bundle into `outDir` without modifying `public/` or `data/`.
 * @param {{ rootDir?: string, outDir?: string, cloudflareAnalyticsToken?: string }} [options]
 */
export function buildPages(options = {}) {
  const rootDir = options.rootDir || DEFAULT_ROOT;
  const outDir = options.outDir || path.join(rootDir, 'dist');
  const listsDir = path.join(rootDir, 'data', 'lists');
  const publicDir = path.join(rootDir, 'public');

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'api', 'lists'), { recursive: true });

  const lists = loadAllLists(listsDir);
  const categories = groupByCategory(lists.filter((list) => list.language === 'pt'));
  const languages = groupByLanguage(lists);

  // 1. Static API JSON files
  fs.writeFileSync(
    path.join(outDir, 'api', 'lists.json'),
    JSON.stringify({ total: lists.length, lists: lists.map(toListSummary) }, null, 2) + '\n',
    'utf8'
  );

  fs.writeFileSync(
    path.join(outDir, 'api', 'categories.json'),
    JSON.stringify(
      {
        totalCategories: categories.length,
        categories,
        totalLanguages: languages.length,
        languages
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  for (const list of lists) {
    fs.writeFileSync(
      path.join(outDir, 'api', 'lists', `${list.slug}.json`),
      JSON.stringify(list, null, 2) + '\n',
      'utf8'
    );
  }

  // 2. Copy static frontend assets
  for (const asset of ['styles.css', 'app.js', 'favicon.svg']) {
    fs.copyFileSync(path.join(publicDir, asset), path.join(outDir, asset));
  }

  // 3. Transform index.html for static subpath + hash routing
  const rawHtml = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
  const analyticsTag = buildCloudflareAnalyticsTag(resolveCloudflareAnalyticsToken(options));
  const staticHtml = rawHtml
    .replace('<html lang="pt-BR" data-theme="light">', '<html lang="pt-BR" data-theme="light" data-static="true">')
    .replace('href="/favicon.svg"', 'href="./favicon.svg"')
    .replace('href="/styles.css"', 'href="./styles.css"')
    .replace('src="/app.js"', 'src="./app.js"')
    .replaceAll('href="/"', 'href="#/"')
    .replaceAll('href="/listas"', 'href="#/listas"')
    .replaceAll('href="/idiomas"', 'href="#/idiomas"')
    .replace('</body>', `${analyticsTag}</body>`);

  fs.writeFileSync(path.join(outDir, 'index.html'), staticHtml, 'utf8');

  // 4. Disable Jekyll processing on GitHub Pages
  fs.writeFileSync(path.join(outDir, '.nojekyll'), '', 'utf8');

  // 5. Redirect direct deep links (/listas or /jogo/:slug) to hash routes
  const notFoundHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Redirecionando — Complete a Lista</title>
  <script>
    (function () {
      var p = window.location.pathname;
      var match = p.match(/^(.*?)\\/(listas|idiomas|jogo\\/[^/]+)\\/?$/);
      if (match) {
        var base = match[1] || '';
        window.location.replace(base + '/#/' + match[2]);
        return;
      }
      var parts = p.split('/').filter(Boolean);
      var repoBase = parts.length > 0 ? '/' + parts[0] + '/' : '/';
      window.location.replace(repoBase);
    })();
  </script>
</head>
<body>
  <p>Redirecionando para <a href="./">Complete a Lista</a>...</p>
</body>
</html>
`;
  fs.writeFileSync(path.join(outDir, '404.html'), notFoundHtml, 'utf8');

  return {
    outDir,
    totalLists: lists.length,
    totalCategories: categories.length,
    totalLanguages: languages.length
  };
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const result = buildPages();
  console.log(
    `Build estático concluído em ${result.outDir} (${result.totalLists} listas, ${result.totalCategories} categorias).`
  );
}
