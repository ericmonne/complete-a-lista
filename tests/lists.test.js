import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  compareByLocale,
  comparePtBR,
  groupByCategory,
  groupByLanguage,
  LANGUAGE_LOCALES,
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

test('loadAllLists loads all 329 lists sorted alphabetically and validates item counts', () => {
  const lists = loadAllLists(LISTS_DIR);
  assert.equal(lists.length, 329, 'Should load all 329 lists (261 PT + 34 EN + 34 ES)');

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
    '200-clubes-de-futebol-do-mundo',
    '200-livros-mais-lidos-do-mundo',
    'en-most-read-books',
    'es-libros-mas-leidos',
    '100-livros-brasileiros-mais-famosos',
    '200-series-de-tv-mais-famosas',
    'filmes-vencedores-oscar-melhor-filme',
    'filmes-com-mais-premios-oscar',
    'atores-com-mais-premios-oscar',
    'atrizes-com-mais-premios-oscar',
    '100-diretores-mais-famosos-do-cinema',
    '100-filmes-franquias-de-terror',
    '100-filmes-franquias-de-acao',
    '100-filmes-franquias-de-drama',
    '200-filmes-franquias-de-animacao',
    '100-filmes-franquias-de-comedia',
    '100-filmes-franquias-brasileiros',
    '100-filmes-franquias-europeus',
    '100-filmes-franquias-de-faroeste',
    '100-filmes-franquias-de-ficcao-cientifica',
    '100-filmes-maior-bilheteria-da-historia',
    '100-jogos-de-videogame-mais-vendidos',
    '100-franquias-de-videogame-mais-vendidas',
    '200-maiores-jogadores-futebol-masculino',
    '200-melhores-jogadores-futebol-seculo-xxi',
    '200-jogadores-famosos-selecao-brasileira',
    'esportes-olimpicos-de-verao',
    'esportes-olimpicos-de-inverno',
    '200-celebridades-brasileiras-mais-famosas',
    '200-celebridades-europeias-mais-famosas',
    '200-celebridades-estadunidenses-mais-famosas',
    '200-bandas-musicais-mais-famosas',
    '200-bandas-de-rock-mais-famosas',
    '100-bandas-de-rock-brasileiras-mais-famosas',
    '100-grupos-de-samba-pagode-mais-famosos',
    '200-artistas-mais-streamings-spotify',
    '200-musicas-de-rock-mais-famosas',
    '200-musicas-brasileiras-mais-famosas',
    '200-musicas-de-rock-brasileiras-mais-famosas',
    '200-musicas-de-mpb-mais-famosas',
    '200-sambas-mais-famosos',
    '200-discos-de-rock-mais-importantes',
    '200-discos-brasileiros-mais-importantes',
    '200-discos-musicais-mais-importantes',
    '200-musicas-pop-anos-1990',
    '200-musicas-pop-anos-2000',
    '200-musicas-pop-anos-2010',
    '200-musicas-mais-tocadas-anos-2020',
    '200-musicas-rock-anos-1990',
    '200-musicas-rock-anos-2000',
    '200-musicas-rock-anos-2010',
    'tem-no-quarto',
    'tem-no-brasil',
    'tem-na-casa',
    'tem-no-hospital',
    'tem-no-banheiro',
    'tem-no-mercado',
    'tem-no-parque-de-diversoes',
    'volei-me-lembra',
    'brasil-me-lembra',
    'natureza-me-lembra',
    'futebol-me-lembra',
    'praia-me-lembra',
    'infancia-me-lembra',
    'escola-me-lembra',
    'festa-junina-me-lembra',
    'natal-me-lembra',
    'viagem-me-lembra',
    'arvores',
    'flores',
    'repteis',
    'mamiferos',
    'artropodes',
    'peixes',
    'anfibios',
    'aves',
    'pedras-preciosas',
    'fauna-brasileira',
    'flora-brasileira',
    'nomes-de-homem-sem-o',
    'nomes-de-mulheres-sem-a',
    'drinks-famosos',
    'temperos',
    'jogos-de-tabuleiro',
    'comida-por-paises',
    'lista-de-supermercado',
    'discos-da-taylor-swift',
    '100-musicas-mais-famosas-taylor-swift',
    'discos-de-the-beatles',
    '100-musicas-mais-famosas-the-beatles',
    '100-musicas-mais-famosas-queen',
    'linguagens-de-programacao',
    '100-sobrenomes-mais-comuns-brasil',
    'objetos-com-a-letra-t',
    '100-maiores-cidades-do-brasil',
    'doces-e-sobremesas',
    '200-filmes-ate-1959',
    '200-filmes-anos-1960',
    '200-filmes-anos-1970',
    '200-filmes-anos-1980',
    '200-filmes-anos-1990',
    '200-filmes-anos-2000',
    '200-filmes-anos-2010',
    '200-pontos-turisticos-mundiais',
    '200-pontos-turisticos-brasileiros',
    '200-personalidades-historicas-mundiais',
    '200-personalidades-historicas-brasileiras',
    '200-personalidades-brasileiras-seculo-xx',
    '200-mitologia-grega',
    '200-personagens-de-anime',
    '200-personagens-de-anime-shonen',
    '200-personagens-da-shonen-jump',
    'personagens-de-cavaleiros-do-zodiaco',
    '200-personagens-de-naruto',
    '200-personagens-de-one-piece',
    '200-personagens-de-dragon-ball',
    '200-personagens-da-disney',
    '200-personagens-da-pixar',
    'pokemons-primeira-geracao',
    'pokemons-segunda-geracao',
    '200-personagens-dc-comics',
    '200-herois-dc-comics',
    '200-viloes-dc-comics',
    '200-personagens-marvel-comics',
    '200-herois-marvel-comics',
    '200-viloes-marvel-comics',
    'astronomia',
    'constelacoes',
    'etnias-indigenas-brasileiras',
    'etnias-indigenas-das-americas',
    'etnias-europeias',
    'etnias-africanas',
    'rio-de-janeiro-me-lembra',
    'sao-paulo-me-lembra',
    'rio-grande-do-sul-me-lembra',
    'para-me-lembra',
    'minas-gerais-me-lembra',
    'pernambuco-me-lembra',
    'bahia-me-lembra',
    'espanha-me-lembra',
    'china-me-lembra',
    'franca-me-lembra',
    'portugal-me-lembra',
    'italia-me-lembra',
    'japao-me-lembra',
    'verao-me-lembra',
    'argentina-me-lembra',
    '200-personagens-de-harry-potter',
    '200-personagens-de-star-wars',
    'musicas-do-bts',
    'grupos-de-k-pop',
    'divas-pop',
    '200-programas-da-tv-brasileira',
    '200-animes',
    'filmes-de-anime',
    '200-animes-shonen',
    'grandes-sagas-dos-quadrinhos-marvel',
    'grandes-sagas-dos-quadrinhos-dc',
    '200-atores-brasileiros-cinema-tv',
    '200-atrizes-brasileiras-cinema-tv',
    '200-atores-hollywood-seculo-xxi',
    '200-atores-hollywood-seculo-xx',
    '200-atrizes-hollywood-seculo-xxi',
    '200-atrizes-hollywood-seculo-xx',
    'personagens-de-senhor-dos-aneis',
    '200-atores-atrizes-mcu',
    'comandos-do-git',
    'comandos-linux',
    '200-personagens-tv-brasileira',
    '200-personagens-literatura-mundial',
    '200-personagens-literatura-brasileira',
    'roupas',
    '200-marcas-de-carro',
    '200-marcas-de-roupa',
    'grifes-famosas',
    'marcas-de-perfume',
    'duplas-sertanejas',
    '200-cidades-arabes',
    '200-cidades-europeias',
    '200-cidades-chinesas',
    '200-cidades-japonesas',
    '200-cidades-anglo-americanas',
    '200-cidades-latino-americanas',
    '200-cidades-africanas',
    'remedios',
    'tabela-periodica',
    'especializacoes-medicas',
    '200-telenovelas-brasileiras',
    '200-personagens-de-videogame',
    'racas-de-cachorro',
    'instrumentos-musicais',
    '200-pilotos-de-formula-1',
    '200-artistas-rap-hip-hop',
    'mitologia-nordica',
    'grandes-invencoes-da-humanidade',
    'fobias',
    'felinos',
    'canideos',
    '200-times-do-futebol-brasileiro',
    ...Array.from({ length: 26 }, (_, i) => `cidades-letra-${String.fromCharCode(97 + i)}`)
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
    assert.equal(
      /^\d+\s+/.test(list.title),
      false,
      `${list.slug} title should not start with item count: ${list.title}`
    );
    assert.equal(
      /mais\s+famos/i.test(list.title),
      false,
      `${list.slug} title should not contain "mais famosos/famosas": ${list.title}`
    );
    assert.ok(list.items.length > 0, `${list.slug} should have items`);
    if (
      list.slug === '200-clubes-de-futebol-do-mundo' ||
      list.slug === '200-personagens-quadrinhos-super-heroi-eua' ||
      list.slug === '200-animes'
    ) {
      assert.ok(list.items.length > 200, `${list.slug} should allow more than 200 items`);
    } else if (list.slug.startsWith('200-')) {
      assert.equal(list.items.length, 200, `${list.slug} should have exactly 200 items`);
      const lastItem = list.items[list.items.length - 1];
      assert.ok(
        lastItem.initial >= 'V',
        `${list.slug} should span A-Z without truncation (got last item ${lastItem.name})`
      );
    } else if (list.slug.startsWith('100-')) {
      assert.equal(list.items.length, 100, `${list.slug} should have exactly 100 items`);
      const lastItem = list.items[list.items.length - 1];
      assert.ok(
        lastItem.initial >= 'V',
        `${list.slug} should span A-Z without truncation (got last item ${lastItem.name})`
      );
    } else if (list.slug !== 'todos-os-paises-do-mundo') {
      assert.ok(list.items.length <= 200, `${list.slug} should respect 200 items default`);
    }
    for (let i = 1; i < list.items.length; i += 1) {
      const locale = LANGUAGE_LOCALES[list.language] || 'pt-BR';
      assert.ok(
        compareByLocale(list.items[i - 1].name, list.items[i].name, locale) <= 0,
        `Items in ${list.slug} not sorted: ${list.items[i - 1].name} before ${list.items[i].name}`
      );
    }
  }
});

test('Oscar lists follow objective cutoffs and include year or win-count suffixes', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));

  const bestPicture = bySlug.get('filmes-vencedores-oscar-melhor-filme');
  assert.equal(bestPicture.itemCount, 98);
  for (const item of bestPicture.items) {
    assert.match(item.suffix, /^\(\d{4}\)$/, `${item.name} must have a 4-digit year suffix`);
  }
  assert.ok(bestPicture.items.some((i) => i.name === 'Uma Batalha Após a Outra' && i.aliases.includes('One Battle After Another')));

  const mostOscars = bySlug.get('filmes-com-mais-premios-oscar');
  assert.equal(mostOscars.itemCount, 70);
  for (const item of mostOscars.items) {
    assert.match(item.suffix, /^\((5|6|7|8|9|10|11)\)$/, `${item.name} must have win count 5-11 suffix`);
  }

  const actors = bySlug.get('atores-com-mais-premios-oscar');
  assert.equal(actors.itemCount, 24);
  for (const item of actors.items) {
    assert.match(item.suffix, /^\((2|3)\)$/, `${item.name} must have win count 2-3 suffix`);
  }

  const actresses = bySlug.get('atrizes-com-mais-premios-oscar');
  assert.equal(actresses.itemCount, 22);
  for (const item of actresses.items) {
    assert.match(item.suffix, /^\((2|3|4)\)$/, `${item.name} must have win count 2-4 suffix`);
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

test('frontend supports resizable left sidebar bounded between 300px and 50% viewport', () => {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(PUBLIC_DIR, 'styles.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8');

  assert.ok(html.includes('id="sidebar-resizer"'), 'index.html must include #sidebar-resizer');
  assert.ok(css.includes('width: var(--sidebar-width, 300px)'), 'styles.css must bind sidebar width to CSS variable');
  assert.ok(appJs.includes('MIN_SIDEBAR_WIDTH = 300'), 'app.js must set 300px minimum width');
  assert.ok(appJs.includes('window.innerWidth * 0.5'), 'app.js must cap width at 50% of viewport');
  assert.ok(appJs.includes('STORAGE_SIDEBAR_WIDTH_KEY'), 'app.js must persist sidebar width');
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
  assert.equal(bolsaMatches.length, 3);
  assert.ok(bolsaMatches.some((l) => l.slug === 'tem-na-bolsa-de-mulher'));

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
    assert.equal(searchJson.total, 3);
    assert.ok(searchJson.lists.some((l) => l.slug === 'tem-na-bolsa-de-mulher'));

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
    assert.equal(catsJson.totalLanguages, 2);

    // GET /api/lists?lang=en and ?lang=es
    const enRes = await fetch(`${baseUrl}/api/lists?lang=en`);
    assert.equal(enRes.status, 200);
    const enJson = await enRes.json();
    assert.equal(enJson.total, 34);

    const esRes = await fetch(`${baseUrl}/api/lists?lang=es`);
    assert.equal(esRes.status, 200);
    const esJson = await esRes.json();
    assert.equal(esJson.total, 34);

    // SPA routes
    for (const route of ['/', '/listas', '/idiomas', '/jogo/tem-na-bolsa-de-mulher', '/jogo/en-animals']) {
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

test('language practice lists include English and Spanish with Portuguese translations and toggle off by default', () => {
  const lists = loadAllLists(LISTS_DIR);
  const languages = groupByLanguage(lists);
  assert.equal(languages.length, 2);
  assert.deepEqual(
    languages.map((l) => l.name),
    ['Espanhol', 'Inglês']
  );

  const expectedEnSlugs = [
    'en-animals',
    'en-food-and-drinks',
    'en-human-body',
    'en-clothes',
    'en-professions',
    'en-in-the-kitchen',
    'en-around-the-house',
    'en-in-the-bathroom',
    'en-countries',
    'en-common-verbs',
    'en-common-adjectives',
    'en-most-read-books',
    'en-in-the-bedroom',
    'en-at-the-hospital',
    'en-at-the-supermarket',
    'en-in-a-womans-purse',
    'en-spices-and-herbs',
    'en-fruits',
    'en-summer-olympic-sports',
    'en-winter-olympic-sports',
    'en-birds',
    'en-fish',
    'en-insects-and-arthropods',
    'en-mammals',
    'en-trees',
    'en-flowers',
    'en-gemstones',
    'en-capitals-of-africa',
    'en-capitals-of-the-americas',
    'en-capitals-of-asia',
    'en-capitals-of-europe',
    'en-capitals-of-oceania',
    'en-vegetables',
    'en-sweets-and-desserts'
  ];
  const expectedEsSlugs = [
    'es-animales',
    'es-comidas-y-bebidas',
    'es-cuerpo-humano',
    'es-ropa',
    'es-profesiones',
    'es-en-la-cocina',
    'es-en-la-casa',
    'es-en-el-bano',
    'es-paises',
    'es-verbos-comunes',
    'es-adjetivos-comunes',
    'es-libros-mas-leidos',
    'es-en-el-dormitorio',
    'es-en-el-hospital',
    'es-en-el-supermercado',
    'es-en-el-bolso-de-mujer',
    'es-especias-y-hierbas',
    'es-frutas',
    'es-deportes-olimpicos-de-verano',
    'es-deportes-olimpicos-de-invierno',
    'es-aves',
    'es-peces',
    'es-insectos-y-artropodos',
    'es-mamiferos',
    'es-arboles',
    'es-flores',
    'es-piedras-preciosas',
    'es-capitales-de-africa',
    'es-capitales-de-america',
    'es-capitales-de-asia',
    'es-capitales-de-europa',
    'es-capitales-de-oceania',
    'es-verduras-y-hortalizas',
    'es-dulces-y-postres'
  ];

  const bySlug = new Map(lists.map((l) => [l.slug, l]));
  assert.equal(bySlug.get('en-summer-olympic-sports')?.itemCount, 63);
  assert.equal(bySlug.get('es-deportes-olimpicos-de-verano')?.itemCount, 63);
  assert.equal(bySlug.get('en-winter-olympic-sports')?.itemCount, 17);
  assert.equal(bySlug.get('es-deportes-olimpicos-de-invierno')?.itemCount, 17);
  assert.equal(bySlug.get('en-capitals-of-africa')?.itemCount, 54);
  assert.equal(bySlug.get('es-capitales-de-africa')?.itemCount, 54);
  assert.equal(bySlug.get('en-capitals-of-the-americas')?.itemCount, 35);
  assert.equal(bySlug.get('es-capitales-de-america')?.itemCount, 35);
  assert.equal(bySlug.get('en-capitals-of-asia')?.itemCount, 49);
  assert.equal(bySlug.get('es-capitales-de-asia')?.itemCount, 49);
  assert.equal(bySlug.get('en-capitals-of-europe')?.itemCount, 45);
  assert.equal(bySlug.get('es-capitales-de-europa')?.itemCount, 45);
  assert.equal(bySlug.get('en-capitals-of-oceania')?.itemCount, 14);
  assert.equal(bySlug.get('es-capitales-de-oceania')?.itemCount, 14);
  for (const slug of [...expectedEnSlugs, ...expectedEsSlugs]) {
    const list = bySlug.get(slug);
    assert.ok(list, `Missing language list: ${slug}`);
    assert.equal(list.hasTranslations, true, `${slug} must have translations`);
    for (const item of list.items) {
      assert.ok(item.translation.length > 0, `Missing translation for "${item.name}" in ${slug}`);
    }
  }

  const appJs = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8');
  assert.match(appJs, /showTranslationHint:\s*false/, 'Translation hint must be OFF by default');
  assert.ok(appJs.includes('id="btn-toggle-translation"'), 'Translation toggle button must exist in game view');
});

test('sports, celebrities, and music lists validate exact counts, year bounds, and optional clues', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));

  assert.equal(bySlug.get('esportes-olimpicos-de-verao')?.itemCount, 63);
  assert.equal(bySlug.get('esportes-olimpicos-de-inverno')?.itemCount, 17);

  for (const slug of [
    '200-maiores-jogadores-futebol-masculino',
    '200-melhores-jogadores-futebol-seculo-xxi',
    '200-celebridades-europeias-mais-famosas',
    '200-bandas-musicais-mais-famosas',
    '200-bandas-de-rock-mais-famosas',
    '200-artistas-mais-streamings-spotify'
  ]) {
    const list = bySlug.get(slug);
    assert.ok(list, `Missing country-clue list: ${slug}`);
    assert.equal(list.hasClues, true);
    assert.equal(list.clueLabel, 'País');
    for (const item of list.items) {
      assert.match(item.clue, /^[A-Z]{3}$/, `${slug}: invalid country clue on "${item.name}"`);
    }
  }

  const decadeBounds = new Map([
    ['200-musicas-pop-anos-1990', [1990, 1999]],
    ['200-musicas-pop-anos-2000', [2000, 2009]],
    ['200-musicas-pop-anos-2010', [2010, 2019]],
    ['200-musicas-mais-tocadas-anos-2020', [2020, 2026]],
    ['200-musicas-rock-anos-1990', [1990, 1999]],
    ['200-musicas-rock-anos-2000', [2000, 2009]],
    ['200-musicas-rock-anos-2010', [2010, 2019]]
  ]);

  const musicWithClueSlugs = [
    '200-musicas-de-rock-mais-famosas',
    '200-musicas-brasileiras-mais-famosas',
    '200-musicas-de-rock-brasileiras-mais-famosas',
    '200-musicas-de-mpb-mais-famosas',
    '200-sambas-mais-famosos',
    '200-discos-de-rock-mais-importantes',
    '200-discos-brasileiros-mais-importantes',
    '200-discos-musicais-mais-importantes',
    ...decadeBounds.keys()
  ];

  for (const slug of musicWithClueSlugs) {
    const list = bySlug.get(slug);
    assert.ok(list, `Missing music list: ${slug}`);
    assert.equal(list.itemCount, 200);
    assert.equal(list.hasClues, true);
    assert.equal(list.clueLabel, 'Artista');
    const bounds = decadeBounds.get(slug);
    for (const item of list.items) {
      assert.match(item.suffix, /^\(\d{4}\)$/, `${slug}: invalid year suffix on "${item.name}"`);
      assert.ok(item.clue.length > 0, `${slug}: missing artist clue on "${item.name}"`);
      if (bounds) {
        const year = Number(item.suffix.slice(1, 5));
        assert.ok(
          year >= bounds[0] && year <= bounds[1],
          `${slug}: year ${year} out of bounds [${bounds[0]}, ${bounds[1]}] for "${item.name}"`
        );
      }
    }
  }

  const yearsExpected = [
    ['200-celebridades-brasileiras-mais-famosas', 'Nascimento', /^\d{4}$/],
    ['200-celebridades-estadunidenses-mais-famosas', 'Nascimento', /^\d{4}$/],
    ['200-celebridades-europeias-mais-famosas', 'Nascimento', /^\d{4}$/],
    ['atores-com-mais-premios-oscar', 'Nasc./Falec.', /^\d{4}(–\d{4})?$/],
    ['atrizes-com-mais-premios-oscar', 'Nasc./Falec.', /^\d{4}(–\d{4})?$/],
    ['100-filmes-franquias-de-acao', 'Ano', /^\d{4}$/],
    ['100-filmes-franquias-de-comedia', 'Ano', /^\d{4}$/],
    ['100-filmes-franquias-de-drama', 'Ano', /^\d{4}$/],
    ['100-filmes-franquias-de-faroeste', 'Ano', /^\d{4}$/],
    ['100-filmes-franquias-de-ficcao-cientifica', 'Ano', /^\d{4}$/],
    ['100-filmes-franquias-de-terror', 'Ano', /^\d{4}$/],
    ['100-filmes-franquias-brasileiros', 'Ano', /^\d{4}$/],
    ['100-filmes-franquias-europeus', 'Ano', /^\d{4}$/],
    ['100-filmes-maior-bilheteria-da-historia', 'Ano', /^\d{4}$/],
    ['200-filmes-franquias-de-animacao', 'Ano', /^\d{4}$/],
    ['filmes-com-mais-premios-oscar', 'Ano', /^\d{4}$/]
  ];
  for (const [slug, expectedLabel, pattern] of yearsExpected) {
    const list = bySlug.get(slug);
    assert.ok(list, `Missing years list: ${slug}`);
    assert.equal(list.hasYears, true, `${slug} must have hasYears`);
    assert.equal(list.yearsLabel, expectedLabel, `${slug} must use yearsLabel "${expectedLabel}"`);
    for (const item of list.items) {
      assert.match(item.years, pattern, `${slug}: invalid years on "${item.name}": "${item.years}"`);
      if (expectedLabel === 'Ano') {
        const y = Number(item.years);
        assert.ok(y >= 1895 && y <= 2026, `${slug}: year ${y} out of range for "${item.name}"`);
      }
    }
  }
  const euCelebs = bySlug.get('200-celebridades-europeias-mais-famosas');
  assert.equal(euCelebs.hasClues, true);
  assert.equal(euCelebs.hasYears, true);

  const appJs = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8');
  assert.ok(appJs.includes('list.hasClues'), 'app.js must support optional list.hasClues');
  assert.ok(appJs.includes('list.clueLabel'), 'app.js must render custom list.clueLabel');
  assert.match(appJs, /showTranslationHint:\s*false/, 'Optional clue toggle must remain OFF by default');
  assert.ok(appJs.includes('id="btn-toggle-years"'), 'Optional years toggle button must exist in game view');
  assert.match(appJs, /showYearsHint:\s*false/, 'Optional years toggle must remain OFF by default');
});

test('themed categories, nature, letter-excluded names, and country dishes satisfy schema rules', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));

  assert.equal(bySlug.get('tem-na-bolsa-de-mulher')?.category, 'Tem em...');
  const cozinha = bySlug.get('itens-de-cozinha');
  assert.equal(cozinha?.category, 'Tem em...');
  assert.equal(cozinha?.title, 'Tem na cozinha');
  assert.equal(bySlug.get('frutas')?.category, 'Natureza');

  const expectedCategories = [
    ['tem-no-quarto', 'Tem em...'],
    ['tem-no-brasil', 'Tem em...'],
    ['tem-na-casa', 'Tem em...'],
    ['tem-no-hospital', 'Tem em...'],
    ['tem-no-banheiro', 'Tem em...'],
    ['tem-no-mercado', 'Tem em...'],
    ['tem-no-parque-de-diversoes', 'Tem em...'],
    ['volei-me-lembra', 'Isso me lembra'],
    ['brasil-me-lembra', 'Isso me lembra'],
    ['natureza-me-lembra', 'Isso me lembra'],
    ['futebol-me-lembra', 'Isso me lembra'],
    ['praia-me-lembra', 'Isso me lembra'],
    ['infancia-me-lembra', 'Isso me lembra'],
    ['escola-me-lembra', 'Isso me lembra'],
    ['festa-junina-me-lembra', 'Isso me lembra'],
    ['natal-me-lembra', 'Isso me lembra'],
    ['viagem-me-lembra', 'Isso me lembra'],
    ['arvores', 'Natureza'],
    ['flores', 'Natureza'],
    ['repteis', 'Natureza'],
    ['mamiferos', 'Natureza'],
    ['artropodes', 'Natureza'],
    ['peixes', 'Natureza'],
    ['anfibios', 'Natureza'],
    ['aves', 'Natureza'],
    ['pedras-preciosas', 'Natureza'],
    ['fauna-brasileira', 'Natureza'],
    ['flora-brasileira', 'Natureza'],
    ['nomes-de-homem-sem-o', 'Nomes'],
    ['nomes-de-mulheres-sem-a', 'Nomes'],
    ['drinks-famosos', 'Comidas e Bebidas'],
    ['temperos', 'Comidas e Bebidas'],
    ['jogos-de-tabuleiro', 'Jogos'],
    ['comida-por-paises', 'Comidas e Bebidas'],
    ['lista-de-supermercado', 'Cotidiano']
  ];
  for (const [slug, cat] of expectedCategories) {
    assert.equal(bySlug.get(slug)?.category, cat, `${slug} must belong to ${cat}`);
  }

  for (const item of bySlug.get('nomes-de-homem-sem-o').items) {
    assert.equal(/o/i.test(normalizeText(item.name)), false, `Unexpected letter O in "${item.name}"`);
    for (const alias of item.aliases) {
      assert.equal(/o/i.test(normalizeText(alias)), false, `Unexpected letter O in alias "${alias}"`);
    }
  }

  for (const item of bySlug.get('nomes-de-mulheres-sem-a').items) {
    assert.equal(/a/i.test(normalizeText(item.name)), false, `Unexpected letter A in "${item.name}"`);
    for (const alias of item.aliases) {
      assert.equal(/a/i.test(normalizeText(alias)), false, `Unexpected letter A in alias "${alias}"`);
    }
  }

  for (const item of bySlug.get('comida-por-paises').items) {
    assert.match(item.suffix, /^\([^)]+\)$/, `Missing country suffix on "${item.name}"`);
  }
});

test('subcategories organize Cinema and Música and new artist, tech, and surname lists validate', () => {
  const lists = loadAllLists(LISTS_DIR);
  const categories = groupByCategory(lists.filter((l) => l.language === 'pt'));
  const catByName = new Map(categories.map((c) => [c.name, c]));

  const cinema = catByName.get('Cinema');
  assert.ok(cinema);
  assert.deepEqual(
    cinema.subcategories.map((s) => [s.name, s.count]),
    [
      ['Elenco e Direção', 10],
      ['Filmes', 19],
      ['Personagens', 10]
    ]
  );
  assert.equal(cinema.ungroupedLists.length, 0);

  const musica = catByName.get('Música');
  assert.ok(musica);
  assert.deepEqual(
    musica.subcategories.map((s) => [s.name, s.count]),
    [
      ['K-Pop', 2],
      ['Música Brasileira', 8],
      ['Pop', 7],
      ['Rock', 9]
    ]
  );
  assert.equal(musica.ungroupedLists.length, 5);

  const bySlug = new Map(lists.map((l) => [l.slug, l]));
  assert.equal(bySlug.get('discos-da-taylor-swift')?.itemCount, 12);
  assert.equal(bySlug.get('discos-de-the-beatles')?.itemCount, 13);
  assert.equal(bySlug.get('100-musicas-mais-famosas-taylor-swift')?.itemCount, 100);
  assert.equal(bySlug.get('100-musicas-mais-famosas-the-beatles')?.itemCount, 100);
  assert.equal(bySlug.get('100-musicas-mais-famosas-queen')?.itemCount, 100);
  assert.ok((bySlug.get('linguagens-de-programacao')?.itemCount || 0) >= 60);
  assert.equal(bySlug.get('linguagens-de-programacao')?.category, 'Tecnologia');
  assert.equal(bySlug.get('100-sobrenomes-mais-comuns-brasil')?.itemCount, 100);
  assert.equal(bySlug.get('100-sobrenomes-mais-comuns-brasil')?.category, 'Nomes');

  for (const slug of ['discos-da-taylor-swift', 'discos-de-the-beatles']) {
    for (const item of bySlug.get(slug).items) {
      assert.match(item.suffix, /^\(\d{4}\)$/, `${slug}: invalid year suffix on "${item.name}"`);
    }
  }

  for (const slug of [
    '100-musicas-mais-famosas-taylor-swift',
    '100-musicas-mais-famosas-the-beatles',
    '100-musicas-mais-famosas-queen'
  ]) {
    const list = bySlug.get(slug);
    assert.equal(list.hasClues, true);
    assert.equal(list.clueLabel, 'Álbum');
    for (const item of list.items) {
      assert.match(item.suffix, /^\(\d{4}\)$/, `${slug}: invalid year suffix on "${item.name}"`);
      assert.ok(item.clue.length > 0, `${slug}: missing album clue on "${item.name}"`);
    }
  }

  const appJs = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8');
  assert.ok(appJs.includes('subcategory-toggle'), 'app.js must render sidebar subcategory folders');
  assert.ok(appJs.includes('id="catalog-subcat-pills"'), 'app.js must render catalog subcategory filter pills');
});

test('objects starting with T, 100 largest Brazilian cities, and A-Z cities satisfy rules', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));

  const objT = bySlug.get('objetos-com-a-letra-t');
  assert.ok(objT);
  assert.equal(objT.category, 'Cotidiano');
  assert.ok(objT.itemCount >= 70);
  for (const item of objT.items) {
    assert.equal(item.initial, 'T', `objetos-com-a-letra-t: "${item.name}" must start with T`);
  }

  const brCities = bySlug.get('100-maiores-cidades-do-brasil');
  assert.ok(brCities);
  assert.equal(brCities.category, 'Geografia');
  assert.equal(brCities.itemCount, 100);
  assert.equal(brCities.hasClues, true);
  assert.equal(brCities.clueLabel, 'Estado');
  for (const item of brCities.items) {
    assert.match(item.clue, /^[A-Z]{2}$/, `100-maiores-cidades-do-brasil: invalid UF "${item.clue}" on "${item.name}"`);
  }

  for (let i = 0; i < 26; i += 1) {
    const lower = String.fromCharCode(97 + i);
    const upper = lower.toUpperCase();
    const slug = `cidades-letra-${lower}`;
    const list = bySlug.get(slug);
    assert.ok(list, `Missing ${slug}`);
    assert.equal(list.category, 'Geografia');
    assert.equal(list.subcategory, 'Cidades por Letra');
    assert.equal(list.hasClues, true);
    assert.equal(list.clueLabel, 'País');
    assert.ok(list.itemCount >= 10 && list.itemCount <= 50, `${slug}: unexpected count ${list.itemCount}`);
    for (const item of list.items) {
      assert.equal(item.initial, upper, `${slug}: "${item.name}" must start with ${upper}`);
      assert.match(item.clue, /^[A-Z]{3}$/, `${slug}: invalid country clue on "${item.name}"`);
    }
  }
});

test('authors, vegetables, meats, bbq, tech, mansion, and haters lists validate', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));

  for (const slug of ['autores-mais-vendidos-de-todos-os-tempos', 'autores-de-ficcao-mais-vendidos']) {
    const list = bySlug.get(slug);
    assert.ok(list, `Missing author list: ${slug}`);
    assert.equal(list.category, 'Literatura');
    assert.equal(list.itemCount, 100);
    assert.equal(list.hasClues, true);
    assert.equal(list.clueLabel, 'País');
    assert.equal(list.hasYears, true);
    assert.equal(list.yearsLabel, 'Nasc./Falec.');
    for (const item of list.items) {
      assert.match(item.clue, /^[A-Z]{3}$/);
      assert.match(item.years, /^\d{4}(–\d{4})?$/);
    }
  }

  const veg = bySlug.get('legumes-e-verduras');
  assert.ok(veg && veg.itemCount >= 60);
  assert.equal(veg.category, 'Natureza');

  const meats = bySlug.get('tipos-de-carnes');
  assert.ok(meats && meats.itemCount >= 60);
  assert.equal(meats.category, 'Comidas e Bebidas');
  assert.equal(meats.hasClues, true);
  assert.equal(meats.clueLabel, 'Animal');
  for (const item of meats.items) {
    assert.ok(item.clue.length > 0, `Missing animal clue on "${item.name}"`);
  }

  const tech = bySlug.get('tecnologia-me-lembra');
  assert.ok(tech && tech.itemCount >= 100 && tech.itemCount <= 200);
  assert.equal(tech.category, 'Isso me lembra');

  const bbq = bySlug.get('churrasco-me-lembra');
  assert.ok(bbq && bbq.itemCount >= 50);
  assert.equal(bbq.category, 'Isso me lembra');

  const mansion = bySlug.get('tem-numa-mansao');
  assert.ok(mansion && mansion.itemCount >= 60);
  assert.equal(mansion.category, 'Tem em...');

  const haters = bySlug.get('celebridades-com-mais-haters');
  assert.ok(haters && haters.itemCount >= 60 && haters.itemCount <= 100);
  assert.equal(haters.category, 'Celebridades');
  assert.equal(haters.hasClues, true);
  assert.equal(haters.clueLabel, 'País');
  assert.equal(haters.hasYears, true);
  assert.equal(haters.yearsLabel, 'Nascimento');
  for (const item of haters.items) {
    assert.match(item.clue, /^[A-Z]{3}$/);
    assert.match(item.years, /^\d{4}$/);
  }
});

test('movie eras, landmarks, history, mythology, anime, disney, pixar, pokemon, and comics lists validate', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));
  const categories = groupByCategory(lists.filter((l) => l.language === 'pt'));
  const catByName = new Map(categories.map((c) => [c.name, c]));

  assert.equal(catByName.get('Anime e Mangá')?.count, 10);
  assert.equal(catByName.get('História e Mitologia')?.count, 5);

  const quadrinhos = catByName.get('Quadrinhos');
  assert.ok(quadrinhos);
  assert.deepEqual(
    quadrinhos.subcategories.map((s) => [s.name, s.count]),
    [
      ['DC Comics', 4],
      ['Marvel Comics', 4]
    ]
  );
  assert.equal(quadrinhos.ungroupedLists.length, 1);

  const movieEraBounds = [
    ['200-filmes-ate-1959', 1902, 1959],
    ['200-filmes-anos-1960', 1960, 1969],
    ['200-filmes-anos-1970', 1970, 1979],
    ['200-filmes-anos-1980', 1980, 1989],
    ['200-filmes-anos-1990', 1990, 1999],
    ['200-filmes-anos-2000', 2000, 2009],
    ['200-filmes-anos-2010', 2010, 2019]
  ];
  for (const [slug, minYear, maxYear] of movieEraBounds) {
    const list = bySlug.get(slug);
    assert.ok(list, `Missing movie era list: ${slug}`);
    assert.equal(list.category, 'Cinema');
    assert.equal(list.subcategory, 'Filmes');
    assert.equal(list.itemCount, 200);
    assert.equal(list.hasYears, true);
    assert.equal(list.yearsLabel, 'Ano');
    for (const item of list.items) {
      assert.match(item.years, /^\d{4}$/, `${slug}: invalid year on "${item.name}"`);
      const year = Number(item.years);
      assert.ok(
        year >= minYear && year <= maxYear,
        `${slug}: year ${year} out of range [${minYear}, ${maxYear}] for "${item.name}"`
      );
    }
  }

  const worldLandmarks = bySlug.get('200-pontos-turisticos-mundiais');
  assert.equal(worldLandmarks?.clueLabel, 'País');
  for (const item of worldLandmarks.items) {
    assert.match(item.clue, /^[A-Z]{3}$/);
  }

  const brLandmarks = bySlug.get('200-pontos-turisticos-brasileiros');
  assert.equal(brLandmarks?.clueLabel, 'Estado');
  for (const item of brLandmarks.items) {
    assert.match(item.clue, /^[A-Z]{2}$/);
  }

  const worldHistory = bySlug.get('200-personalidades-historicas-mundiais');
  assert.equal(worldHistory?.clueLabel, 'País');
  assert.equal(worldHistory?.yearsLabel, 'Nasc./Falec.');
  for (const item of worldHistory.items) {
    assert.match(item.clue, /^[A-Z]{3}$/);
    assert.ok(item.years.length > 0);
  }

  for (const slug of ['200-personalidades-historicas-brasileiras', '200-personalidades-brasileiras-seculo-xx']) {
    const list = bySlug.get(slug);
    assert.equal(list?.yearsLabel, 'Nasc./Falec.');
    for (const item of list.items) {
      assert.match(item.years, /^\d{4}(–\d{4})?$/);
    }
  }

  const cdz = bySlug.get('personagens-de-cavaleiros-do-zodiaco');
  assert.ok(cdz && cdz.itemCount >= 140 && cdz.itemCount <= 200);
  const seiya = cdz.items.find((i) => i.name === 'Seiya de Pégaso');
  assert.ok(seiya && seiya.aliases.includes('Seiya'), 'CDZ must display Seiya de Pégaso and accept Seiya');

  const gen1 = bySlug.get('pokemons-primeira-geracao');
  assert.equal(gen1?.category, 'Games');
  assert.equal(gen1?.itemCount, 151);
  assert.equal(gen1?.clueLabel, 'Tipo');

  const gen2 = bySlug.get('pokemons-segunda-geracao');
  assert.equal(gen2?.category, 'Games');
  assert.equal(gen2?.itemCount, 100);
  assert.equal(gen2?.clueLabel, 'Tipo');

  for (const slug of [
    '200-personagens-da-disney',
    '200-personagens-da-pixar',
    '200-mitologia-grega',
    '200-personagens-de-anime',
    '200-personagens-de-anime-shonen',
    '200-personagens-da-shonen-jump',
    '200-personagens-de-naruto',
    '200-personagens-de-one-piece',
    '200-personagens-de-dragon-ball',
    '200-personagens-dc-comics',
    '200-herois-dc-comics',
    '200-viloes-dc-comics',
    '200-personagens-marvel-comics',
    '200-herois-marvel-comics',
    '200-viloes-marvel-comics'
  ]) {
    const list = bySlug.get(slug);
    assert.ok(list && list.itemCount === 200, `${slug} must have 200 items`);
    assert.equal(list.hasClues, true, `${slug} must have clues`);
  }
});

test('science, ethnicities, reminders subcategories, Harry Potter, Star Wars, BTS, K-Pop, Pop Divas, and Brazilian TV validate', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));
  const categories = groupByCategory(lists.filter((l) => l.language === 'pt'));
  const catByName = new Map(categories.map((c) => [c.name, c]));

  assert.equal(catByName.get('Ciência')?.count, 4);
  assert.equal(bySlug.get('astronomia')?.itemCount, 200);
  const constelacoes = bySlug.get('constelacoes');
  assert.equal(constelacoes?.itemCount, 88);
  assert.equal(constelacoes?.clueLabel, 'Hemisfério');

  assert.equal(catByName.get('Sociedade e Cultura')?.count, 4);
  for (const slug of [
    'etnias-indigenas-brasileiras',
    'etnias-indigenas-das-americas',
    'etnias-europeias',
    'etnias-africanas'
  ]) {
    const list = bySlug.get(slug);
    assert.ok(list && list.itemCount >= 170 && list.itemCount <= 200, `${slug}: unexpected count ${list?.itemCount}`);
    assert.equal(list.hasClues, true, `${slug} must have clues`);
  }

  const isso = catByName.get('Isso me lembra');
  assert.ok(isso);
  assert.deepEqual(
    isso.subcategories.map((s) => [s.name, s.count]),
    [
      ['Estados Brasileiros', 7],
      ['Países', 8]
    ]
  );
  assert.equal(isso.ungroupedLists.length, 12);

  for (const slug of [
    'rio-de-janeiro-me-lembra',
    'sao-paulo-me-lembra',
    'rio-grande-do-sul-me-lembra',
    'para-me-lembra',
    'minas-gerais-me-lembra',
    'pernambuco-me-lembra',
    'bahia-me-lembra',
    'espanha-me-lembra',
    'china-me-lembra',
    'franca-me-lembra',
    'portugal-me-lembra',
    'italia-me-lembra',
    'japao-me-lembra',
    'verao-me-lembra',
    'argentina-me-lembra',
    '200-personagens-de-harry-potter',
    '200-personagens-de-star-wars',
    '200-programas-da-tv-brasileira'
  ]) {
    assert.equal(bySlug.get(slug)?.itemCount, 200, `${slug} must have 200 items`);
  }

  assert.equal(bySlug.get('200-programas-da-tv-brasileira')?.clueLabel, 'Emissora');

  const bts = bySlug.get('musicas-do-bts');
  assert.ok(bts && bts.itemCount >= 140 && bts.itemCount <= 200);
  assert.equal(bts.subcategory, 'K-Pop');
  assert.equal(bts.clueLabel, 'Álbum');
  for (const item of bts.items) {
    assert.match(item.suffix, /^\(\d{4}\)$/);
    assert.ok(item.clue.length > 0);
  }

  const kpop = bySlug.get('grupos-de-k-pop');
  assert.ok(kpop && kpop.itemCount >= 140 && kpop.itemCount <= 200);
  assert.equal(kpop.subcategory, 'K-Pop');
  assert.equal(kpop.clueLabel, 'Tipo');
  assert.equal(kpop.yearsLabel, 'Estreia');
  for (const item of kpop.items) {
    assert.match(item.years, /^\d{4}$/);
    assert.ok(item.clue.length > 0);
  }

  const divas = bySlug.get('divas-pop');
  assert.ok(divas && divas.itemCount >= 170 && divas.itemCount <= 200);
  assert.equal(divas.subcategory, 'Pop');
  assert.equal(divas.clueLabel, 'País');
  assert.equal(divas.yearsLabel, 'Nasc./Falec.');
  for (const item of divas.items) {
    assert.match(item.clue, /^[A-Z]{3}$/);
    assert.match(item.years, /^\d{4}(–\d{4})?$/);
  }
});

test('anime, shonen anime, Marvel sagas, and DC sagas lists validate', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));

  const animes = bySlug.get('200-animes');
  assert.equal(animes?.category, 'Anime e Mangá');
  assert.equal(animes?.itemCount, 201);
  assert.equal(animes?.yearsLabel, 'Ano');
  assert.ok(animes.items.some((i) => i.name === 'Dragon Ball'));
  assert.ok(animes.items.some((i) => i.name === 'Dragon Ball Z'));
  assert.ok(animes.items.some((i) => i.name === 'Aggretsuko'));
  assert.ok(animes.items.some((i) => i.name === 'Wind Breaker'));
  assert.equal(animes.items.some((i) => i.clue === 'Filme'), false, '200-animes must contain only series');
  for (const item of animes.items) {
    assert.ok(item.clue.length > 0);
    assert.match(item.years, /^\d{4}$/);
  }

  const animeFilms = bySlug.get('filmes-de-anime');
  assert.equal(animeFilms?.category, 'Anime e Mangá');
  assert.ok(animeFilms && animeFilms.itemCount >= 100 && animeFilms.itemCount <= 200);
  assert.equal(animeFilms.clueLabel, 'Diretor / Estúdio');
  assert.equal(animeFilms.yearsLabel, 'Ano');
  for (const item of animeFilms.items) {
    assert.ok(item.clue.length > 0);
    assert.match(item.years, /^\d{4}$/);
  }

  const shonen = bySlug.get('200-animes-shonen');
  assert.equal(shonen?.category, 'Anime e Mangá');
  assert.equal(shonen?.itemCount, 200);
  assert.equal(shonen?.yearsLabel, 'Ano');
  for (const item of shonen.items) {
    assert.ok(item.clue.length > 0);
    assert.match(item.years, /^\d{4}$/);
  }

  const marvelSagas = bySlug.get('grandes-sagas-dos-quadrinhos-marvel');
  assert.equal(marvelSagas?.category, 'Quadrinhos');
  assert.equal(marvelSagas?.subcategory, 'Marvel Comics');
  assert.ok(marvelSagas && marvelSagas.itemCount >= 130 && marvelSagas.itemCount <= 200);
  assert.equal(marvelSagas.clueLabel, 'Núcleo');
  assert.equal(marvelSagas.yearsLabel, 'Ano');
  assert.ok(marvelSagas.items.some((i) => i.name === 'Guerra Civil' && i.aliases.includes('Civil War')));
  for (const item of marvelSagas.items) {
    assert.ok(item.clue.length > 0);
    assert.match(item.years, /^\d{4}$/);
  }

  const dcSagas = bySlug.get('grandes-sagas-dos-quadrinhos-dc');
  assert.equal(dcSagas?.category, 'Quadrinhos');
  assert.equal(dcSagas?.subcategory, 'DC Comics');
  assert.ok(dcSagas && dcSagas.itemCount >= 130 && dcSagas.itemCount <= 200);
  assert.equal(dcSagas.clueLabel, 'Núcleo');
  assert.equal(dcSagas.yearsLabel, 'Ano');
  assert.ok(dcSagas.items.some((i) => i.name === 'A Piada Mortal' && i.aliases.includes('The Killing Joke')));
  for (const item of dcSagas.items) {
    assert.ok(item.clue.length > 0);
    assert.match(item.years, /^\d{4}$/);
  }

  const hqUsa = bySlug.get('200-personagens-quadrinhos-super-heroi-eua');
  assert.equal(hqUsa?.itemCount, 211);
  for (const requiredName of [
    'Avalanche',
    'Big Barda',
    'Blob',
    'Comissário Gordon',
    'Groxo',
    'Gwen Stacy',
    'Mary Jane Watson',
    'Motoqueiro Fantasma',
    'Pyro',
    'Senhor Frio',
    'Tia May',
    'Tio Ben'
  ]) {
    assert.ok(hqUsa.items.some((i) => i.name === requiredName), `Missing "${requiredName}" in hqUsa`);
  }
  const groxo = hqUsa.items.find((i) => i.name === 'Groxo');
  assert.ok(groxo && groxo.aliases.includes('Grouxo'), 'Groxo must accept Grouxo alias');
});

test('actors, MCU, LOTR, tech commands, fashion, cars, sertanejo, regional cities, health, and periodic table validate', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));
  const categories = groupByCategory(lists.filter((l) => l.language === 'pt'));
  const catByName = new Map(categories.map((c) => [c.name, c]));

  assert.equal(catByName.get('Moda e Beleza')?.count, 4);
  assert.equal(catByName.get('Medicina e Saúde')?.count, 3);
  assert.equal(catByName.get('Tecnologia')?.count, 3);

  const geo = catByName.get('Geografia');
  assert.ok(geo);
  assert.deepEqual(
    geo.subcategories.map((s) => [s.name, s.count]),
    [
      ['Cidades por Letra', 26],
      ['Cidades por Região', 7]
    ]
  );

  const tabela = bySlug.get('tabela-periodica');
  assert.equal(tabela?.category, 'Ciência');
  assert.equal(tabela?.itemCount, 118);
  assert.equal(tabela?.clueLabel, 'Símbolo');
  assert.equal(tabela?.yearsLabel, 'Nº Atômico');

  assert.ok((bySlug.get('especializacoes-medicas')?.itemCount || 0) >= 60);
  assert.ok((bySlug.get('remedios')?.itemCount || 0) >= 150);
  assert.ok((bySlug.get('comandos-do-git')?.itemCount || 0) >= 65);
  assert.equal(bySlug.get('comandos-linux')?.itemCount, 200);
  assert.equal(bySlug.get('personagens-de-senhor-dos-aneis')?.category, 'Cinema');
  assert.equal(bySlug.get('personagens-de-senhor-dos-aneis')?.subcategory, 'Personagens');
  assert.ok((bySlug.get('personagens-de-senhor-dos-aneis')?.itemCount || 0) >= 75);

  for (const slug of [
    '200-atores-brasileiros-cinema-tv',
    '200-atrizes-brasileiras-cinema-tv',
    '200-atores-hollywood-seculo-xxi',
    '200-atores-hollywood-seculo-xx',
    '200-atrizes-hollywood-seculo-xxi',
    '200-atrizes-hollywood-seculo-xx',
    '200-atores-atrizes-mcu',
    '200-personagens-tv-brasileira',
    '200-personagens-literatura-mundial',
    '200-personagens-literatura-brasileira',
    '200-marcas-de-carro',
    '200-marcas-de-roupa',
    '200-cidades-arabes',
    '200-cidades-europeias',
    '200-cidades-chinesas',
    '200-cidades-japonesas',
    '200-cidades-anglo-americanas',
    '200-cidades-latino-americanas',
    '200-cidades-africanas'
  ]) {
    assert.equal(bySlug.get(slug)?.itemCount, 200, `${slug} must have 200 items`);
  }
});

test('telenovelas, vg characters, dog breeds, instruments, F1, rap, Norse myth, inventions, phobias, felines, canids, and BR clubs validate', () => {
  const lists = loadAllLists(LISTS_DIR);
  const bySlug = new Map(lists.map((l) => [l.slug, l]));

  for (const slug of [
    '200-telenovelas-brasileiras',
    '200-personagens-de-videogame',
    '200-pilotos-de-formula-1',
    '200-artistas-rap-hip-hop',
    '200-times-do-futebol-brasileiro'
  ]) {
    const list = bySlug.get(slug);
    assert.equal(list?.itemCount, 200, `${slug} must have 200 items`);
    assert.equal(list.hasClues, true, `${slug} must have clues`);
  }

  const invencoes = bySlug.get('grandes-invencoes-da-humanidade');
  assert.ok(invencoes && invencoes.itemCount >= 120);
  const aviao = invencoes.items.find((i) => i.name === 'Avião');
  assert.equal(aviao?.clue, 'Santos Dumont');

  assert.ok((bySlug.get('racas-de-cachorro')?.itemCount || 0) >= 150);
  assert.ok((bySlug.get('instrumentos-musicais')?.itemCount || 0) >= 100);
  assert.ok((bySlug.get('mitologia-nordica')?.itemCount || 0) >= 110);
  assert.equal(bySlug.get('fobias')?.itemCount, 200);
  assert.equal(bySlug.get('fobias')?.clueLabel, 'Medo de...');
  assert.ok((bySlug.get('felinos')?.itemCount || 0) >= 35);
  assert.ok((bySlug.get('canideos')?.itemCount || 0) >= 30);
});

test('buildPages generates static GitHub Pages bundle with API JSONs and relative assets', () => {
  const tempOut = fs.mkdtempSync(path.join(os.tmpdir(), 'complete-a-lista-pages-'));
  try {
    const result = buildPages({ rootDir: ROOT_DIR, outDir: tempOut });
    assert.equal(result.totalLists, 329);
    assert.ok(result.totalCategories >= 23);
    assert.equal(result.totalLanguages, 2);

    const indexHtml = fs.readFileSync(path.join(tempOut, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('data-static="true"'));
    assert.ok(indexHtml.includes('href="./styles.css"'));
    assert.ok(indexHtml.includes('src="./app.js"'));
    assert.ok(indexHtml.includes('href="#/listas"'));
    assert.ok(indexHtml.includes('href="#/idiomas"'));
    assert.ok(indexHtml.includes('src="https://static.cloudflareinsights.com/beacon.min.js"'));
    assert.ok(indexHtml.includes('data-cf-beacon=\'{"token":"f1fcef5d88764252b19e6c233bd0fe08"}\''));

    assert.ok(fs.existsSync(path.join(tempOut, '.nojekyll')));
    assert.ok(fs.existsSync(path.join(tempOut, '404.html')));
    assert.ok(fs.existsSync(path.join(tempOut, 'styles.css')));
    assert.ok(fs.existsSync(path.join(tempOut, 'app.js')));

    const listsJson = JSON.parse(fs.readFileSync(path.join(tempOut, 'api', 'lists.json'), 'utf8'));
    assert.equal(listsJson.total, 329);
    assert.equal(listsJson.lists.length, 329);

    const catsJson = JSON.parse(fs.readFileSync(path.join(tempOut, 'api', 'categories.json'), 'utf8'));
    assert.equal(catsJson.totalCategories, result.totalCategories);
    assert.equal(catsJson.totalLanguages, 2);

    const bolsa = JSON.parse(
      fs.readFileSync(path.join(tempOut, 'api', 'lists', 'tem-na-bolsa-de-mulher.json'), 'utf8')
    );
    assert.equal(bolsa.slug, 'tem-na-bolsa-de-mulher');
    assert.ok(bolsa.items.length > 0);

    const enAnimals = JSON.parse(
      fs.readFileSync(path.join(tempOut, 'api', 'lists', 'en-animals.json'), 'utf8')
    );
    assert.equal(enAnimals.language, 'en');
    assert.ok(enAnimals.items.some((i) => i.name === 'Butterfly' && i.translation === 'Borboleta'));

    const clubs = JSON.parse(
      fs.readFileSync(path.join(tempOut, 'api', 'lists', '200-clubes-de-futebol-do-mundo.json'), 'utf8')
    );
    assert.equal(clubs.slug, '200-clubes-de-futebol-do-mundo');
    assert.equal(clubs.items.length, 239);
  } finally {
    fs.rmSync(tempOut, { recursive: true, force: true });
  }
});

test('buildPages injects Cloudflare Web Analytics only in static output and allows disabling it', () => {
  const publicHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  assert.equal(publicHtml.includes('cloudflareinsights.com'), false);

  const tempOut = fs.mkdtempSync(path.join(os.tmpdir(), 'complete-a-lista-no-analytics-'));
  try {
    buildPages({ rootDir: ROOT_DIR, outDir: tempOut, cloudflareAnalyticsToken: 'off' });
    const indexHtml = fs.readFileSync(path.join(tempOut, 'index.html'), 'utf8');
    assert.equal(indexHtml.includes('cloudflareinsights.com'), false);
  } finally {
    fs.rmSync(tempOut, { recursive: true, force: true });
  }
});
