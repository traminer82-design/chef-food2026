import { useEffect, useState } from 'react';
import { scaleLine, splitSteps } from './text';
import { CATEGORIES, sanitizeCategory, type Category, type Draft, type Recipe } from './types';

const FACTORS = [0.5, 1, 1.5, 2, 3];

function useScale() {
  const [f, setF] = useState(1);
  const ui = (
    <div className="scale">
      {FACTORS.map((x) => (
        <button key={x} className={f === x ? 'on' : ''} onClick={() => setF(x)}>×{String(x).replace('.', ',')}</button>
      ))}
    </div>
  );
  return [f, ui] as const;
}

function Body({ r, f }: { r: Recipe; f: number }) {
  return (
    <>
      <h3>Ingredienti</h3>
      <ul className="ing">{r.ingredients.map((l, i) => <li key={i}>{scaleLine(l, f)}</li>)}</ul>
      {r.baking && <p className="baking">🔥 {r.baking}</p>}
      <h3>Procedimento</h3>
      {splitSteps(r.method).map((p, i) => <p key={i} className="step">{p}</p>)}
      {!r.method && <p className="muted">Nessun procedimento scritto.</p>}
    </>
  );
}

export function RecipeView(p: {
  r: Recipe; onBack: () => void; onEdit: () => void; onCook: () => void; onFav: () => void;
  onShare: () => void; onDelete: () => void; onCopy: () => void;
}) {
  const { r } = p;
  const [f, scaleUi] = useScale();
  return (
    <div className="detail">
      <div className="bar">
        <button onClick={p.onBack}>← Indietro</button>
        <button onClick={p.onFav}>{r.favorite ? '★' : '☆'}</button>
        <button className="primary" onClick={p.onCook}>👨‍🍳 Modalità cucina</button>
      </div>
      <h2>{r.title}</h2>
      <p className="muted">
        {r.category}
        {r.foreign ? ` · di ${r.ownerName || 'altro account'} (sola lettura)` : r.shared ? ' · condivisa con il team' : ''}
      </p>
      {scaleUi}
      <Body r={r} f={f} />
      <div className="bar wrap">
        {r.foreign ? (
          <button onClick={p.onCopy}>Copia nelle mie ricette</button>
        ) : (
          <>
            <button onClick={p.onEdit}>✏️ Modifica</button>
            <button onClick={p.onShare}>{r.shared ? '🔒 Smetti di condividere' : '☁️ Condividi con il team'}</button>
          </>
        )}
        <button className="danger" onClick={p.onDelete}>🗑 Elimina</button>
      </div>
    </div>
  );
}

export function Cooking({ r, onClose }: { r: Recipe; onClose: () => void }) {
  const [f, scaleUi] = useScale();
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const get = async () => { try { lock = (await navigator.wakeLock?.request('screen')) ?? null; } catch { /* non supportato */ } };
    const vis = () => { if (document.visibilityState === 'visible') void get(); };
    void get();
    document.addEventListener('visibilitychange', vis);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('keydown', esc); void lock?.release(); };
  }, [onClose]);
  return (
    <div className="cooking">
      <div className="bar">
        <button className="primary" onClick={onClose}>✕ Chiudi</button>
        {scaleUi}
      </div>
      <h1>{r.title}</h1>
      <div className="cols">
        <section><Body r={{ ...r, method: '' }} f={f} /></section>
        <section><h3>Procedimento</h3>{splitSteps(r.method).map((s, i) => <p key={i} className="step">{s}</p>)}</section>
      </div>
    </div>
  );
}

export function RecipeForm({ initial, onSave, onCancel }: { initial: Recipe; onSave: (r: Recipe) => void; onCancel: () => void }) {
  const [r, setR] = useState(initial);
  const [ing, setIng] = useState(initial.ingredients.join('\n'));
  const set = <K extends keyof Recipe>(k: K, v: Recipe[K]) => setR((x) => ({ ...x, [k]: v }));
  const ok = r.title.trim() && ing.trim();
  return (
    <div className="detail form">
      <div className="bar">
        <button onClick={onCancel}>Annulla</button>
        <button className="primary" disabled={!ok} onClick={() => onSave({ ...r, title: r.title.trim(), ingredients: ing.split('\n').map((l) => l.trim()).filter(Boolean) })}>Salva</button>
      </div>
      <label>Nome<input value={r.title} onChange={(e) => set('title', e.target.value)} /></label>
      <label>Autore / fonte (es. IAL)<input value={r.author} onChange={(e) => set('author', e.target.value)} /></label>
      <label>Categoria
        <select value={r.category} onChange={(e) => set('category', sanitizeCategory(e.target.value))}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label>Ingredienti (uno per riga, es. “500 g Farina 00”)<textarea rows={9} value={ing} onChange={(e) => setIng(e.target.value)} /></label>
      <label>Cottura<input value={r.baking} onChange={(e) => set('baking', e.target.value)} placeholder="180°C per 25 min" /></label>
      <label>Procedimento (riga vuota tra una fase e l’altra)<textarea rows={12} value={r.method} onChange={(e) => set('method', e.target.value)} /></label>
    </div>
  );
}

export function Review({ drafts, onSave, onCancel }: { drafts: Draft[]; onSave: (d: Draft[]) => void; onCancel: () => void }) {
  const [items, setItems] = useState(drafts.map((d) => ({ ...d, on: true })));
  const upd = (i: number, p: Partial<Draft & { on: boolean }>) => setItems((a) => a.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const n = items.filter((x) => x.on).length;
  return (
    <div className="modal">
      <div className="sheet">
        <h2>Ricette trovate: {items.length}</h2>
        <p className="muted">Controlla i nomi. Quelle con nome uguale a una già presente hanno “Variante” o l’autore accanto.</p>
        <div className="scroll">
          {items.map((d, i) => (
            <div key={i} className={`rev ${d.on ? '' : 'off'}`}>
              <label className="row"><input type="checkbox" checked={d.on} onChange={(e) => upd(i, { on: e.target.checked })} />
                <input value={d.title} onChange={(e) => upd(i, { title: e.target.value })} /></label>
              <div className="row">
                <select value={d.category} onChange={(e) => upd(i, { category: e.target.value as Category })}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <span className="muted">{d.ingredients.length} ingredienti{d.method ? ' · con procedimento' : ''}</span>
              </div>
              {d.similarTo && <p className="warn">Simile a “{d.similarTo}” (già presente)</p>}
              {d.review && <p className="warn">⚠ Da ricontrollare: {d.review}</p>}
            </div>
          ))}
        </div>
        <div className="bar">
          <button onClick={onCancel}>Scarta</button>
          <button className="primary" disabled={!n} onClick={() => onSave(items.filter((x) => x.on))}>Salva {n}</button>
        </div>
      </div>
    </div>
  );
}
