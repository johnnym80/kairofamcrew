// Textos en 4 idiomas. i18n/en|es|de|zh.json salen de los strings.xml de Android (mismas claves).
// i18n/web.json tiene solo los textos que existen en la versión web.
const LANGS = ['es', 'en', 'de', 'zh'];
const KEY = 'kairo.lang';
let lang = 'es';
let dict = {};
let plural = new Intl.PluralRules('es');

function pickLang() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch {}
  if (saved && LANGS.includes(saved)) return saved;
  for (const l of navigator.languages || [navigator.language || 'es']) {
    const base = l.toLowerCase().split('-')[0];
    if (LANGS.includes(base)) return base;
  }
  return 'es';
}

export async function loadI18n(forced) {
  lang = forced && LANGS.includes(forced) ? forced : pickLang();
  const [main, web] = await Promise.all([
    fetch(`i18n/${lang}.json`).then(r => r.json()),
    fetch('i18n/web.json').then(r => r.json()),
  ]);
  dict = { ...main, ...(web[lang] || web.es) };
  plural = new Intl.PluralRules(lang === 'zh' ? 'zh-CN' : lang);
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
  return lang;
}

export function setLang(l) {
  try { l ? localStorage.setItem(KEY, l) : localStorage.removeItem(KEY); } catch {}
  return loadI18n(l);
}

export const currentLang = () => lang;

// Formato de Android: %1$s, %2$d, %s, %d
function fmt(s, args) {
  let i = 0;
  return s.replace(/%(?:(\d+)\$)?([sd])/g, (_, n, type) => {
    const v = args[n ? Number(n) - 1 : i++];
    return v === undefined ? '' : String(v);
  });
}

export function t(key, ...args) {
  const s = dict[key];
  if (typeof s !== 'string') return key;
  return fmt(s, args);
}

export function tp(key, count, ...args) {
  const p = dict[key];
  if (!p || typeof p !== 'object') return key;
  const s = p[plural.select(count)] ?? p.other ?? '';
  return fmt(s, args.length ? args : [count]);
}
