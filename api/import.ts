import { GoogleGenAI, Type } from '@google/genai';
import type { VercelRequest, VercelResponse } from '@vercel/node';

const CATEGORIES = [
  'pasticceria', 'dolci e dolci lievitati', 'panificazione', 'pasta fresca', 'biscotti',
  'dolci da colazione', 'glasse e ganache', 'gelato', 'gastronomia', 'cbt', 'pasticceria ial'
];

const SYSTEM = `Sei un maestro pasticcere e chef italiano che digitalizza ricettari professionali da foto, appunti manoscritti e pagine di PDF.
REGOLE:
1. Fedeltà assoluta ai dosaggi: numeri, decimali e unità (g, kg, ml, l, pz, °C, %) esattamente come scritti. Mai inventare o arrotondare.
2. Ingredienti: una riga ciascuno, es. "500 g Farina 00 W280", "3 Tuorli". Se ci sono sotto-ricette (frolla + crema…) prefissa ogni riga con "[Nome base] ".
3. Una voce per OGNI ricetta distinta. Se una ricetta continua da una pagina all'altra, uniscila. NON unire mai ricette con nome uguale o simile: restituiscile separate.
4. author: chi ha fatto la ricetta o la fonte scritta accanto/sotto al titolo (es. "IAL", "Massari", "di Marco"). Vuoto se assente.
5. method: procedimento COMPLETO, fasi separate da una riga vuota, senza riassumere. baking: temperatura, tempo, vapore/valvola o temperatura al cuore.
6. Abbreviazioni da cucina (q.b., t.a., alb., tuorli, min., h) interpretale; se un valore è illeggibile o tagliato NON inventarlo: segnalalo in "review".
7. category: SOLO una tra: ${CATEGORIES.join(', ')}.`;

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    recipes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING }, author: { type: Type.STRING }, category: { type: Type.STRING },
          ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
          method: { type: Type.STRING }, baking: { type: Type.STRING }, review: { type: Type.STRING }
        },
        required: ['title', 'category', 'ingredients']
      }
    }
  },
  required: ['recipes']
};

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function clean(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const it of raw.slice(0, 100) as Record<string, unknown>[]) {
    const ingredients = Array.isArray(it?.ingredients)
      ? it.ingredients.filter((i): i is string => typeof i === 'string').map((i) => i.trim().slice(0, 240)).filter(Boolean).slice(0, 150)
      : [];
    const title = str(it?.title, 120);
    if (!title || ingredients.length === 0) continue;
    const cat = str(it?.category, 60).toLowerCase();
    out.push({
      title, ingredients, author: str(it?.author, 80), category: CATEGORIES.includes(cat) ? cat : 'pasticceria',
      method: str(it?.method, 30000), baking: str(it?.baking, 600), review: str(it?.review, 220) || undefined
    });
  }
  return out;
}

async function authorized(header: string | undefined): Promise<{ ok: boolean; status: number; error?: string }> {
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return { ok: false, status: 401, error: 'Accedi con Google nell’app per usare l’importazione AI.' };
  const key = process.env.VITE_FIREBASE_API_KEY;
  if (!key) return { ok: false, status: 500, error: 'VITE_FIREBASE_API_KEY mancante sul server.' };
  try {
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: token })
    });
    const data = (await r.json()) as { users?: Array<{ email?: string; emailVerified?: boolean }> };
    const u = data.users?.[0];
    if (!r.ok || !u?.email) return { ok: false, status: 401, error: 'Sessione scaduta: esci e rientra con Google.' };
    const allowed = (process.env.ALLOWED_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (allowed.length === 0 || !allowed.includes(u.email.toLowerCase()))
      return { ok: false, status: 403, error: 'Questo account non è autorizzato all’importazione AI.' };
    return { ok: true, status: 200 };
  } catch {
    return { ok: false, status: 502, error: 'Impossibile verificare l’accesso. Riprova tra poco.' };
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return void res.status(405).json({ error: 'Metodo non consentito.' });
  const auth = await authorized(req.headers.authorization);
  if (!auth.ok) return void res.status(auth.status).json({ error: auth.error });

  const images = (req.body as { images?: unknown })?.images;
  if (!Array.isArray(images) || images.length === 0 || images.length > 4 || !images.every((i) => typeof i === 'string' && i.length > 100))
    return void res.status(400).json({ error: 'Immagini non valide.' });
  if (!process.env.GEMINI_API_KEY) return void res.status(500).json({ error: 'GEMINI_API_KEY mancante sul server.' });

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
      contents: [{
        role: 'user',
        parts: [
          { text: `Estrai tutte le ricette visibili in ${images.length === 1 ? 'questa immagine' : 'queste immagini (pagine consecutive)'}.` },
          ...images.map((data) => ({ inlineData: { data: data as string, mimeType: 'image/jpeg' } }))
        ]
      }],
      config: { systemInstruction: SYSTEM, responseMimeType: 'application/json', responseSchema: SCHEMA, maxOutputTokens: 32768 }
    });
    let parsed: { recipes?: unknown } = {};
    try { parsed = JSON.parse((response.text || '{}').trim()); } catch { /* risposta troncata */ }
    res.status(200).json({ recipes: clean(parsed.recipes) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return void res.status(429).json({ error: 'Limite richieste AI raggiunto, riprovo.' });
    if (msg.includes('403') || msg.includes('API_KEY')) return void res.status(500).json({ error: 'Chiave Gemini non valida (GEMINI_API_KEY).' });
    console.error(msg);
    res.status(500).json({ error: 'Lettura AI non riuscita. Prova con una foto più nitida.' });
  }
}
