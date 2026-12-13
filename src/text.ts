import type { Draft, Recipe } from './types';

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Chiave del nome "puro": senza autore (— Nome) e senza (Variante n). */
export function coreKey(title: string): string {
  return strip(title.split(' — ')[0])
    .replace(/\(variante\s*\d+\)/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Non unisce MAI ricette con nome uguale o simile:
 * - se è indicato l'autore/fonte, resta scritto accanto al nome ("Frolla — IAL");
 * - se nome e autore coincidono con una ricetta già presente, diventa "(Variante 2)", "(Variante 3)"…
 */
export function disambiguate(drafts: Draft[], existing: Recipe[]): Draft[] {
  const pool = existing
    .filter((r) => !r.deleted)
    .map((r) => ({ core: coreKey(r.title), author: strip(r.author || '').trim(), title: r.title }));
  return drafts.map((d) => {
    const core = coreKey(d.title);
    const author = strip(d.author || '').trim();
    let base = d.title.replace(/\s*\(variante\s*\d+\)\s*$/i, '').trim();
    if (author && !strip(base).includes(author)) base = `${base} — ${d.author.trim()}`;
    const sameCount = pool.filter((p) => p.core === core && p.author === author).length;
    const title = (sameCount > 0 ? `${base} (Variante ${sameCount + 1})` : base).slice(0, 140);
    const similar = pool.find((p) => p.core === core);
    pool.push({ core, author, title });
    return { ...d, title, similarTo: similar?.title };
  });
}

const NUM = /^(\s*(?:\[[^\]]*\]\s*)?)(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)(.*)$/s;

function fmt(n: number): string {
  const r = n >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100;
  return String(r).replace('.', ',');
}

/** Moltiplica la quantità a inizio riga: "500 g Farina" x1,5 → "750 g Farina". */
export function scaleLine(line: string, f: number): string {
  if (f === 1) return line;
  const m = line.match(NUM);
  if (!m) return line;
  let n: number;
  if (m[2].includes('/')) {
    const [a, b] = m[2].split('/').map((x) => parseFloat(x));
    n = a / b;
  } else n = parseFloat(m[2].replace(',', '.'));
  if (!isFinite(n)) return line;
  return `${m[1]}${fmt(n * f)}${m[3]}`;
}

export function splitSteps(method: string): string[] {
  return method.split(/\n{2,}|\n(?=\d+[.)]\s)/).map((s) => s.trim()).filter(Boolean);
}
