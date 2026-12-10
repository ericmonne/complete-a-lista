import fs from 'node:fs';
import path from 'node:path';

/**
 * Normalizes text for accent-insensitive, case-insensitive, punctuation-tolerant matching.
 * @param {string} str
 * @returns {string}
 */
export function normalizeText(str) {
  if (typeof str !== 'string') return '';
  return str
    .toLocaleLowerCase('pt-BR')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd')
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const LANGUAGE_LABELS = {
  pt: 'Português',
  en: 'Inglês',
  es: 'Espanhol'
};

export const LANGUAGE_LOCALES = {
  pt: 'pt-BR',
  en: 'en-US',
  es: 'es-ES'
};

/**
 * Compares two strings using a given locale's alphabetical sorting.
 * @param {string} a
 * @param {string} b
 * @param {string} [locale='pt-BR']
 * @returns {number}
 */
export function compareByLocale(a, b, locale = 'pt-BR') {
  return String(a).localeCompare(String(b), locale, { sensitivity: 'base' });
}

/**
 * Compares two strings using Portuguese (Brazil) alphabetical sorting.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function comparePtBR(a, b) {
  return compareByLocale(a, b, 'pt-BR');
}

const LETTER_OR_DIGIT_RE = /\p{L}|\p{N}/u;

/**
 * Counts alphanumeric characters (letters or digits) in an item name.
 * @param {string} name
 * @returns {number}
 */
export function countLetters(name) {
  let count = 0;
  for (const ch of String(name)) {
    if (LETTER_OR_DIGIT_RE.test(ch)) {
      count += 1;
    }
  }
  return count;
}

function stripDiacriticsChar(ch) {
  const folded = String(ch)
    .replace(/ø/g, 'o')
    .replace(/Ø/g, 'O')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return folded || ch;
}

/**
 * Formats an item hint showing the first letter of every word (without diacritics, uppercase),
 * '?' for subsequent letters/digits, preserving spaces/hyphens/punctuation, and appending the
 * total letter count in parentheses.
 * Example: "Batom" -> "B???? (5)", "Escova de dente" -> "E????? D? D???? (13)",
 * "Guarda-chuva" -> "G?????-C???? (11)".
 * @param {string} name
 * @returns {string}
 */
export function maskItem(name) {
  const chars = Array.from(String(name).trim());
  if (chars.length === 0) return ' (0)';

  let masked = '';
  let count = 0;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (LETTER_OR_DIGIT_RE.test(ch)) {
      count += 1;
      const isWordInitial = i === 0 || /[\s\-/]/.test(chars[i - 1]);
      if (isWordInitial) {
        masked += stripDiacriticsChar(ch).toLocaleUpperCase('pt-BR');
      } else {
        masked += '?';
      }
    } else {
      masked += ch;
    }
  }

  return `${masked} (${count})`;
}

/**
 * Normalizes a single raw item entry (string or object) into a canonical structure.
 * @param {string|{name: string, suffix?: string, translation?: string, clue?: string, years?: string, aliases?: string[]}} rawItem
 * @returns {{ name: string, suffix: string, translation: string, clue: string, years: string, displayName: string, aliases: string[], hint: string, letterCount: number, initial: string }}
 */
function normalizeItem(rawItem) {
  const name = typeof rawItem === 'string' ? rawItem.trim() : String(rawItem?.name ?? '').trim();
  const suffix = typeof rawItem === 'object' && rawItem?.suffix ? String(rawItem.suffix).trim() : '';
  const translation =
    typeof rawItem === 'object' && rawItem?.translation ? String(rawItem.translation).trim() : '';
  const clue = typeof rawItem === 'object' && rawItem?.clue ? String(rawItem.clue).trim() : '';
  const years = typeof rawItem === 'object' && rawItem?.years ? String(rawItem.years).trim() : '';
  const rawAliases = typeof rawItem === 'object' && Array.isArray(rawItem?.aliases) ? rawItem.aliases : [];
  const aliases = Array.from(
    new Set(
      rawAliases
        .map((a) => String(a).trim())
        .filter((a) => a.length > 0 && normalizeText(a) !== normalizeText(name))
    )
  ).sort(comparePtBR);

  const initialChar = Array.from(name).find((ch) => LETTER_OR_DIGIT_RE.test(ch)) || name[0] || '';
  const initial = stripDiacriticsChar(initialChar).toLocaleUpperCase('pt-BR');
  const displayName = suffix ? `${name} ${suffix}` : name;
  const baseHint = maskItem(name);
  const hint = suffix ? `${baseHint} ${suffix}` : baseHint;

  return {
    name,
    suffix,
    translation,
    clue,
    years,
    displayName,
    aliases,
    hint,
    letterCount: countLetters(name),
    initial
  };
}

/**
 * Loads, validates, deduplicates, and alphabetically sorts all list JSON files in a directory.
 * @param {string} listsDir
 * @returns {Array<object>}
 */
export function loadAllLists(listsDir) {
  if (!fs.existsSync(listsDir)) {
    return [];
  }

  const files = fs
    .readdirSync(listsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort(comparePtBR);

  const lists = [];

  for (const fileName of files) {
    const filePath = path.join(listsDir, fileName);
    const rawContent = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(rawContent);

    const slug = String(parsed.slug || fileName.replace(/\.json$/i, '')).trim();
    const title = String(parsed.title || slug).trim();
    const category = String(parsed.category || 'Geral').trim();
    const subcategory = String(parsed.subcategory || '').trim();
    const language = String(parsed.language || 'pt').trim().toLowerCase();
    const languageLabel = LANGUAGE_LABELS[language] || language.toUpperCase();
    const locale = LANGUAGE_LOCALES[language] || 'pt-BR';
    const description = String(parsed.description || '').trim();
    const tags = Array.isArray(parsed.tags)
      ? Array.from(new Set(parsed.tags.map((t) => String(t).trim()).filter(Boolean))).sort(comparePtBR)
      : [];

    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const seen = new Set();
    const normalizedItems = [];

    for (const rawItem of rawItems) {
      const item = normalizeItem(rawItem);
      if (!item.name) continue;
      const key = normalizeText(item.name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      normalizedItems.push(item);
    }

    normalizedItems.sort((a, b) => compareByLocale(a.name, b.name, locale));

    const items = normalizedItems.map((item, index) => ({
      id: index + 1,
      ...item
    }));

    const hasTranslations = items.some((item) => Boolean(item.translation));
    const hasClues = items.some((item) => Boolean(item.clue));
    const clueLabel = String(parsed.clueLabel || (hasTranslations ? 'Tradução' : 'Dica')).trim();
    const hasYears = items.some((item) => Boolean(item.years));
    const yearsLabel = String(parsed.yearsLabel || 'Nascimento').trim();

    lists.push({
      slug,
      title,
      category,
      subcategory,
      language,
      languageLabel,
      hasTranslations,
      hasClues,
      clueLabel,
      hasYears,
      yearsLabel,
      description,
      tags,
      itemCount: items.length,
      items
    });
  }

  lists.sort((a, b) => comparePtBR(a.title, b.title));
  return lists;
}

/**
 * Returns public summary metadata for a list (without exposing the full answer list).
 * @param {object} list
 * @returns {object}
 */
export function toListSummary(list) {
  return {
    slug: list.slug,
    title: list.title,
    category: list.category,
    subcategory: list.subcategory,
    language: list.language,
    languageLabel: list.languageLabel,
    hasTranslations: list.hasTranslations,
    hasClues: list.hasClues,
    clueLabel: list.clueLabel,
    hasYears: list.hasYears,
    yearsLabel: list.yearsLabel,
    description: list.description,
    tags: list.tags,
    itemCount: list.itemCount
  };
}

/**
 * Groups lists by category in pt-BR alphabetical order, with lists inside each category sorted alphabetically.
 * @param {Array<object>} lists
 * @returns {Array<{ name: string, count: number, lists: Array<object> }>}
 */
export function groupByCategory(lists) {
  const map = new Map();

  for (const list of lists) {
    const cat = list.category || 'Geral';
    if (!map.has(cat)) {
      map.set(cat, []);
    }
    map.get(cat).push(toListSummary(list));
  }

  return Array.from(map.entries())
    .sort((a, b) => comparePtBR(a[0], b[0]))
    .map(([name, catLists]) => {
      const subMap = new Map();
      const ungrouped = [];

      for (const item of catLists) {
        if (item.subcategory) {
          if (!subMap.has(item.subcategory)) {
            subMap.set(item.subcategory, []);
          }
          subMap.get(item.subcategory).push(item);
        } else {
          ungrouped.push(item);
        }
      }

      const subcategories = Array.from(subMap.entries())
        .sort((a, b) => comparePtBR(a[0], b[0]))
        .map(([subName, subLists]) => ({
          name: subName,
          count: subLists.length,
          lists: [...subLists].sort((a, b) => comparePtBR(a.title, b.title))
        }));

      return {
        name,
        count: catLists.length,
        lists: [...catLists].sort((a, b) => comparePtBR(a.title, b.title)),
        subcategories,
        ungroupedLists: [...ungrouped].sort((a, b) => comparePtBR(a.title, b.title))
      };
    });
}

/**
 * Groups non-Portuguese practice lists by language name in alphabetical order.
 * @param {Array<object>} lists
 * @returns {Array<{ code: string, name: string, count: number, lists: Array<object> }>}
 */
export function groupByLanguage(lists) {
  const map = new Map();

  for (const list of lists) {
    if (!list.language || list.language === 'pt') continue;
    const code = list.language;
    const name = list.languageLabel || code.toUpperCase();
    if (!map.has(code)) {
      map.set(code, { code, name, lists: [] });
    }
    map.get(code).lists.push(toListSummary(list));
  }

  return Array.from(map.values())
    .sort((a, b) => comparePtBR(a.name, b.name))
    .map((entry) => ({
      code: entry.code,
      name: entry.name,
      count: entry.lists.length,
      lists: [...entry.lists].sort((a, b) => comparePtBR(a.title, b.title))
    }));
}

/**
 * Filters lists using accent-insensitive substring matching on title, category, language, description, or tags.
 * @param {Array<object>} lists
 * @param {string} query
 * @returns {Array<object>}
 */
export function searchLists(lists, query) {
  const q = normalizeText(query);
  if (!q) return [...lists];

  return lists.filter((list) => {
    const haystack = [
      list.title,
      list.category,
      list.subcategory,
      list.language,
      list.languageLabel,
      list.description,
      ...(list.tags || [])
    ]
      .map(normalizeText)
      .join(' ');
    return haystack.includes(q);
  });
}
