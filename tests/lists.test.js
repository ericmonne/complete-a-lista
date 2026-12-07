import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  comparePtBR,
  groupByCategory,
  loadAllLists,
  maskItem,
  normalizeText,
  searchLists
} from '../lib/lists.js';
import { buildPages } from '../scripts/build-pages.js';
import { createServer } from '../server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const LISTS_DIR = path.join(ROOT_DIR, 'data', 'lists');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

test('maskItem reveals first letter of every word without diacritics and counts letters/digits', () => {
  assert.equal(maskItem('Batom'), 'B???? (5)');
  assert.equal(maskItem('Guarda-chuva'), 'G?????-C???? (11)');
  assert.equal(maskItem('Escova de dente'), 'E????? D? D???? (13)');
  assert.equal(maskItem('Água'), 'A??? (4)');
  assert.equal(maskItem('Óculos de sol'), 'O????? D? S?? (11)');
});

test('loadAllLists loads all 31 lists sorted alphabetically and validates item counts', () => {
  const lists = loadAllLists(LISTS_DIR);
  assert.equal(lists.length, 31, 'Should load all 31 lists');

  const expectedSlugs = [
    'paises-da-africa',
    'paises-da-america',
    'paises-da-asia',
    'paises-da-europa',
    'paises-da-oceania',
    'capitais-da-africa',
    'capitais-da-america',
    'capitais-da-asia',
    'capitais-da-europa',
    'capitais-da-oceania',
    '200-maiores-cidades-do-mundo',
    'todos-os-paises-do-mundo',
    '200-personagens-quadrinhos-super-heroi-eua',
    '200-personagens-masculinos-cinema-live-action',
    '200-personagens-femininos-cinema-live-action',
    '200-personagens-masculinos-tv-live-action',
    '200-personagens-femininos-tv-live-action',
    '200-personagens-masculinos-cinema-animacao',
    '200-personagens-femininos-cinema-animacao',
    '200-personagens-masculinos-tv-animacao',
    '200-personagens-femininos-tv-animacao',
    '200-personagens-cinema-live-action',
    '200-personagens-literatura-ocidental',
    '200-nomes-masculinos-brasil',
    '200-nomes-femininos-brasil',
    '200-clubes-de-futebol-do-mundo'
  ];

  const slugSet = new Set(lists.map((l) => l.slug));
  for (const slug of expectedSlugs) {
    assert.ok(slugSet.has(slug), `Missing expected list: ${slug}`);
  }

  for (let i = 1; i < lists.length; i += 1) {
    assert.ok(
      comparePtBR(lists[i - 1].title, lists[i].title) <= 0,
      `Lists not sorted: ${lists[i - 1].title} before ${lists[i].title}`
    );
  }

  for (const list of lists) {
    assert.ok(list.items.length > 0, `${list.slug} should have items`);
    if (list.slug === '200-clubes-de-futebol-do-mundo') {
      assert.ok(list.items.length > 200, `${list.slug} should allow more than 200 clubs`);
    } else if (list.slug.startsWith('200-')) {
      assert.equal(list.items.length, 200, `${list.slug} should have exactly 200 items`);
      const lastItem = list.items[list.items.length - 1];
      assert.ok(
        lastItem.initial >= 'V',
        `${list.slug} should span A-Z without truncation (got last item ${lastItem.name})`
      );
    } else if (list.slug !== 'todos-os-paises-do-mundo') {
      assert.ok(list.items.length <= 200, `${list.slug} should respect 200 items default`);
    }
    for (let i = 1; i < list.items.length; i += 1) {
      assert.ok(
        comparePtBR(list.items[i - 1].name, list.items[i].name) <= 0,
        `Items in ${list.slug} not sorted: ${list.items[i - 1].name} before ${list.items[i].name}`
      );
    }
  }
});

test('200-item lists include expected S-Z iconic entries', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));
  const expectedEntries = [
    ['200-maiores-cidades-do-mundo', ['São Paulo', 'Tóquio', 'Xangai', 'Rio de Janeiro']],
    ['200-nomes-masculinos-brasil', ['Paulo', 'Pedro', 'Yuri']],
    ['200-nomes-femininos-brasil', ['Vanessa', 'Vitória', 'Zilda']],
    ['200-personagens-cinema-live-action', ['Yoda', 'Zorro', 'Wandinha Addams']],
    ['200-personagens-masculinos-cinema-animacao', ['WALL-E', 'Woody']],
    ['200-personagens-femininos-cinema-animacao', ['Zelda']],
    ['200-personagens-masculinos-tv-live-action', ['Walter White']],
    ['200-personagens-femininos-tv-live-action', ['Wandinha Addams']],
    ['200-personagens-masculinos-tv-animacao', ['Wolverine', 'Zuko']],
    ['200-personagens-femininos-tv-animacao', ['Zelda']],
    ['200-personagens-literatura-ocidental', ['Winston Smith']]
  ];

  for (const [slug, names] of expectedEntries) {
    const list = bySlug.get(slug);
    assert.ok(list, `Missing list ${slug}`);
    for (const name of names) {
      assert.ok(
        list.items.some((i) => i.name === name),
        `Expected "${name}" in ${slug}`
      );
    }
  }
});

test('football clubs list includes country codes, Ajax rename, and all requested clubs', () => {
  const lists = loadAllLists(LISTS_DIR);
  const clubs = lists.find((l) => l.slug === '200-clubes-de-futebol-do-mundo');
  assert.ok(clubs, 'Clubs list must exist');
  assert.ok(clubs.items.length > 200);

  for (const item of clubs.items) {
    assert.match(item.suffix, /^\([A-Z]{3}\)$/, `Club ${item.name} must have a 3-letter country code suffix`);
    assert.ok(item.displayName.endsWith(item.suffix), `displayName must end with suffix for ${item.name}`);
    assert.ok(item.hint.endsWith(item.suffix), `hint must end with suffix for ${item.name}`);
  }

  const ajax = clubs.items.find((i) => i.name === 'Ajax');
  assert.ok(ajax, 'Ajax must exist as primary name');
  assert.equal(ajax.suffix, '(HOL)');
  assert.ok(ajax.aliases.includes('AFC Ajax'), 'AFC Ajax should be an alias of Ajax');
  assert.equal(clubs.items.some((i) => i.name === 'AFC Ajax'), false);

  const requiredTeams = [
    'Vasco da Gama',
    'Valencia',
    'Werder Bremen',
    'Dínamo de Moscou',
    'Vélez Sarsfield',
    'West Ham',
    'Leicester',
    'Bordeaux',
    'Once Caldas',
    'Zenit',
    'Rubin Kazan',
    'Krasnodar',
    'Vitória'
  ];
  for (const team of requiredTeams) {
    assert.ok(
      clubs.items.some((i) => i.name === team),
      `Missing required club: ${team}`
    );
  }

  const bilingualChecks = [
    ['Bayern de Munique', 'Bayern München'],
    ['Inter de Milão', 'Internazionale'],
    ['Estrela Vermelha', 'Crvena Zvezda'],
    ['Olympique de Marselha', 'Olympique de Marseille'],
    ['Milan', 'AC Milan'],
    ['Roma', 'AS Roma'],
    ['Mônaco', 'AS Monaco'],
    ['Copenhague', 'FC København']
  ];
  for (const [ptName, originalAlias] of bilingualChecks) {
    const club = clubs.items.find((i) => i.name === ptName);
    assert.ok(club, `Expected Portuguese club name: ${ptName}`);
    assert.ok(
      club.aliases.includes(originalAlias),
      `Expected original-language alias "${originalAlias}" for "${ptName}"`
    );
  }
});

test('frontend requires confirmation modal before revealing all items', () => {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8');

  assert.ok(html.includes('id="confirm-modal"'), 'index.html must include #confirm-modal');
  assert.ok(html.includes('id="confirm-cancel"'), 'index.html must include #confirm-cancel');
  assert.ok(html.includes('id="confirm-accept"'), 'index.html must include #confirm-accept');
  assert.ok(appJs.includes('openConfirmModal('), 'app.js must open confirmation modal');
  assert.match(
    appJs,
    /btnGiveUp\.addEventListener\('click'[\s\S]*?openConfirmModal\(/,
    'btnGiveUp click handler must call openConfirmModal before revealing items'
  );
});

test('groupByCategory sorts categories and lists within each category alphabetically', () => {
  const lists = loadAllLists(LISTS_DIR);
  const categories = groupByCategory(lists);

  assert.ok(categories.length >= 3);
  for (let i = 1; i < categories.length; i += 1) {
    assert.ok(comparePtBR(categories[i - 1].name, categories[i].name) <= 0);
  }
  for (const cat of categories) {
    for (let i = 1; i < cat.lists.length; i += 1) {
      assert.ok(comparePtBR(cat.lists[i - 1].title, cat.lists[i].title) <= 0);
    }
  }
});

test('searchLists matches partial and accent-insensitive queries', () => {
  const lists = loadAllLists(LISTS_DIR);

  const bolsaMatches = searchLists(lists, 'bolsa');
  assert.equal(bolsaMatches.length, 1);
  assert.equal(bolsaMatches[0].slug, 'tem-na-bolsa-de-mulher');

  const noAccentMatches = searchLists(lists, 'acessorios');
  assert.ok(noAccentMatches.some((l) => l.slug === 'tem-na-bolsa-de-mulher'));

  const brasilMatches = searchLists(lists, 'brasil');
  assert.ok(brasilMatches.some((l) => l.slug === 'capitais-do-brasil'));

  assert.equal(normalizeText('Óculos de Sol'), 'oculos de sol');
  assert.equal(normalizeText('Brøndby'), 'brondby');
  assert.equal(normalizeText('VÉLEZ SARSFIELD'), 'velez sarsfield');
});

test('HTTP server serves API endpoints, SPA routes, and 404 responses', async () => {
  const server = createServer({ listsDir: LISTS_DIR, publicDir: PUBLIC_DIR });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // GET /api/lists
    const allRes = await fetch(`${baseUrl}/api/lists`);
    assert.equal(allRes.status, 200);
    const allJson = await allRes.json();
    assert.ok(allJson.total >= 5);
    assert.equal(allJson.lists.length, allJson.total);

    // GET /api/lists?q=bolsa
    const searchRes = await fetch(`${baseUrl}/api/lists?q=bolsa`);
    assert.equal(searchRes.status, 200);
    const searchJson = await searchRes.json();
    assert.equal(searchJson.total, 1);
    assert.equal(searchJson.lists[0].slug, 'tem-na-bolsa-de-mulher');

    // GET /api/lists/tem-na-bolsa-de-mulher
    const detailRes = await fetch(`${baseUrl}/api/lists/tem-na-bolsa-de-mulher`);
    assert.equal(detailRes.status, 200);
    const detailJson = await detailRes.json();
    assert.equal(detailJson.title, 'Tem na bolsa de mulher');
    assert.ok(detailJson.items.some((i) => i.name === 'Batom' && i.hint === 'B???? (5)'));

    // GET /api/lists/nao-existe -> 404
    const notFoundRes = await fetch(`${baseUrl}/api/lists/nao-existe`);
    assert.equal(notFoundRes.status, 404);

    // GET /api/categories
    const catsRes = await fetch(`${baseUrl}/api/categories`);
    assert.equal(catsRes.status, 200);
    const catsJson = await catsRes.json();
    assert.ok(catsJson.totalCategories >= 3);

    // SPA routes
    for (const route of ['/', '/listas', '/jogo/tem-na-bolsa-de-mulher']) {
      const pageRes = await fetch(`${baseUrl}${route}`);
      assert.equal(pageRes.status, 200);
      const html = await pageRes.text();
      assert.ok(html.includes('Complete a Lista'));
      assert.ok(html.includes('/app.js'));
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('buildPages generates static GitHub Pages bundle with API JSONs and relative assets', () => {
  const tempOut = fs.mkdtempSync(path.join(os.tmpdir(), 'complete-a-lista-pages-'));
  try {
    const result = buildPages({ rootDir: ROOT_DIR, outDir: tempOut });
    assert.equal(result.totalLists, 31);
    assert.ok(result.totalCategories >= 8);

    const indexHtml = fs.readFileSync(path.join(tempOut, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('data-static="true"'));
    assert.ok(indexHtml.includes('href="./styles.css"'));
    assert.ok(indexHtml.includes('src="./app.js"'));
    assert.ok(indexHtml.includes('href="#/listas"'));

    assert.ok(fs.existsSync(path.join(tempOut, '.nojekyll')));
    assert.ok(fs.existsSync(path.join(tempOut, '404.html')));
    assert.ok(fs.existsSync(path.join(tempOut, 'styles.css')));
    assert.ok(fs.existsSync(path.join(tempOut, 'app.js')));

    const listsJson = JSON.parse(fs.readFileSync(path.join(tempOut, 'api', 'lists.json'), 'utf8'));
    assert.equal(listsJson.total, 31);
    assert.equal(listsJson.lists.length, 31);

    const catsJson = JSON.parse(fs.readFileSync(path.join(tempOut, 'api', 'categories.json'), 'utf8'));
    assert.equal(catsJson.totalCategories, result.totalCategories);

    const bolsa = JSON.parse(
      fs.readFileSync(path.join(tempOut, 'api', 'lists', 'tem-na-bolsa-de-mulher.json'), 'utf8')
    );
    assert.equal(bolsa.slug, 'tem-na-bolsa-de-mulher');
    assert.ok(bolsa.items.length > 0);

    const clubs = JSON.parse(
      fs.readFileSync(path.join(tempOut, 'api', 'lists', '200-clubes-de-futebol-do-mundo.json'), 'utf8')
    );
    assert.equal(clubs.slug, '200-clubes-de-futebol-do-mundo');
    assert.equal(clubs.items.length, 239);
  } finally {
    fs.rmSync(tempOut, { recursive: true, force: true });
  }
});
