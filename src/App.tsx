import { get, set } from 'idb-keyval';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { useEffect, useMemo, useRef, useState } from 'react';
import { auth, cloudEnabled, provider } from './firebase';
import { importFiles } from './importer';
import { syncRecipes } from './sync';
import { disambiguate } from './text';
import { DEMO } from './demo';
import { CATEGORIES, newRecipe, type Draft, type Recipe } from './types';
import { Cooking, RecipeForm, RecipeView, Review } from './ui';

type Mode = { t: 'list' } | { t: 'view'; id: string } | { t: 'edit'; r: Recipe } | { t: 'cook'; id: string };

export default function App() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [lastPull, setLastPull] = useState(0);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<Mode>({ t: 'list' });
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [menu, setMenu] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLInputElement>(null);

  const toast = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 5000); };

  useEffect(() => {
    void (async () => {
      const saved = (await get<Recipe[]>('recipes')) || [];
      setRecipes(saved.length || !__PREVIEW__ ? saved : DEMO);
      setLastPull((await get<number>('lastPull')) || 0);
      setReady(true);
      void navigator.storage?.persist?.();
    })();
    return auth ? onAuthStateChanged(auth, setUser) : undefined;
  }, []);
  useEffect(() => { if (ready) { void set('recipes', recipes); void set('lastPull', lastPull); } }, [recipes, lastPull, ready]);

  const live = useMemo(() => recipes.filter((r) => !r.deleted), [recipes]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return live
      .filter((r) => (!cat || r.category === cat) && (!onlyFav || r.favorite) &&
        (!s || `${r.title} ${r.author} ${r.ingredients.join(' ')}`.toLowerCase().includes(s)))
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title, 'it'));
  }, [live, q, cat, onlyFav]);

  const patch = (id: string, p: Partial<Recipe>) =>
    setRecipes((a) => a.map((r) => (r.id === id ? { ...r, ...p, updatedAt: Date.now() } : r)));
  const current = mode.t === 'view' || mode.t === 'cook' ? live.find((r) => r.id === mode.id) : undefined;

  const save = (r: Recipe) => {
    setRecipes((a) => (a.some((x) => x.id === r.id) ? a.map((x) => (x.id === r.id ? { ...r, updatedAt: Date.now() } : x)) : [...a, { ...r, updatedAt: Date.now() }]));
    setMode({ t: 'view', id: r.id });
  };
  const remove = (r: Recipe) => {
    if (!confirm(`Eliminare “${r.title}”?`)) return;
    setRecipes((a) => (r.pushedAt ? a.map((x) => (x.id === r.id ? { ...x, deleted: true, updatedAt: Date.now() } : x)) : a.filter((x) => x.id !== r.id)));
    setMode({ t: 'list' });
  };

  const signIn = async () => {
    if (!auth) return null;
    try { return (await signInWithPopup(auth, provider)).user; }
    catch (e) { toast(String((e as { code?: string }).code) === 'auth/popup-closed-by-user' ? '' : 'Accesso Google non riuscito.'); return null; }
  };

  const sync = async () => {
    if (!cloudEnabled) return toast('Cloud non configurato: vedi la guida.');
    const u = user || (await signIn());
    if (!u) return;
    setBusy('Sincronizzazione…');
    try {
      const r = await syncRecipes(recipes, u, lastPull);
      setRecipes(r.recipes);
      setLastPull(r.lastPull);
      toast(`Sincronizzato: ${r.sent} inviate, ${r.received} ricevute.`);
    } catch (e) { toast(`Sincronizzazione non riuscita: ${e instanceof Error ? e.message : e}`); }
    setBusy('');
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    if (!cloudEnabled) return toast('Per leggere foto e PDF serve il cloud configurato.');
    const u = user || (await signIn());
    if (!u) return;
    try {
      const res = await importFiles([...files], () => u.getIdToken(), setBusy);
      setBusy('');
      if (!res.drafts.length) return toast(res.failed ? 'Lettura non riuscita. Riprova con foto più nitide.' : 'Nessuna ricetta riconosciuta.');
      setDrafts(disambiguate(res.drafts, recipes));
      if (res.failed) toast(`${res.failed} parti non lette: puoi ricaricarle dopo.`);
    } catch (e) { setBusy(''); toast(e instanceof Error ? e.message : 'Importazione non riuscita.'); }
  };

  const exportBackup = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(live, null, 1)], { type: 'application/json' }));
    a.download = `ricettario-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const importBackup = async (f?: File) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as Recipe[];
      const map = new Map(recipes.map((r) => [r.id, r]));
      for (const r of data) if (r?.id && r.title && (!map.get(r.id) || map.get(r.id)!.updatedAt < r.updatedAt)) map.set(r.id, { ...newRecipe(), ...r });
      setRecipes([...map.values()]);
      toast('Backup importato.');
    } catch { toast('File di backup non valido.'); }
  };

  if (!ready) return <div className="loading">Caricamento…</div>;
  if (mode.t === 'cook' && current) return <Cooking r={current} onClose={() => setMode({ t: 'view', id: current.id })} />;

  return (
    <div className={`app ${mode.t !== 'list' ? 'has-detail' : ''}`}>
      <header>
        <h1>🍞 Ricettario</h1>
        <input className="search" type="search" placeholder="Cerca ricetta, ingrediente, autore…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="bar wrap">
          <button className="primary" onClick={() => setMode({ t: 'edit', r: newRecipe() })}>＋ Nuova</button>
          <button onClick={() => fileRef.current?.click()}>📄 PDF / foto</button>
          <button onClick={() => camRef.current?.click()}>📷 Scatta</button>
          <button onClick={sync}>☁️ Sincronizza</button>
          <button onClick={() => setMenu((m) => !m)}>⋯</button>
        </div>
        {menu && (
          <div className="menu">
            <button onClick={exportBackup}>⬇ Salva backup (file)</button>
            <button onClick={() => backupRef.current?.click()}>⬆ Ripristina backup</button>
            {cloudEnabled && (user
              ? <button onClick={() => void signOut(auth!)}>Esci ({user.email})</button>
              : <button onClick={() => void signIn()}>Accedi con Google</button>)}
          </div>
        )}
        <div className="chips">
          <button className={!cat && !onlyFav ? 'on' : ''} onClick={() => { setCat(''); setOnlyFav(false); }}>Tutte ({live.length})</button>
          <button className={onlyFav ? 'on' : ''} onClick={() => setOnlyFav((v) => !v)}>★ Preferite</button>
          {CATEGORIES.filter((c) => live.some((r) => r.category === c)).map((c) => (
            <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(cat === c ? '' : c)}>{c}</button>
          ))}
        </div>
      </header>

      <main>
        <ul className="list">
          {shown.map((r) => (
            <li key={r.id} className={mode.t === 'view' && mode.id === r.id ? 'sel' : ''} onClick={() => setMode({ t: 'view', id: r.id })}>
              <strong>{r.favorite ? '★ ' : ''}{r.title}</strong>
              <span className="muted">{r.category}{r.foreign ? ` · ${r.ownerName}` : r.shared ? ' · ☁️' : ''}</span>
            </li>
          ))}
          {!shown.length && <li className="empty">{live.length ? 'Nessun risultato.' : 'Nessuna ricetta: premi “＋ Nuova” oppure carica un PDF o una foto del quaderno.'}</li>}
        </ul>
        {mode.t === 'view' && current && (
          <RecipeView r={current} onBack={() => setMode({ t: 'list' })} onEdit={() => setMode({ t: 'edit', r: current })}
            onCook={() => setMode({ t: 'cook', id: current.id })} onFav={() => patch(current.id, { favorite: !current.favorite })}
            onShare={() => patch(current.id, { shared: !current.shared })} onDelete={() => remove(current)}
            onCopy={() => { const c = newRecipe({ ...current, id: crypto.randomUUID(), title: `${current.title} (copia)`, foreign: false, shared: false, ownerUid: undefined, ownerName: undefined, pushedAt: undefined }); save(c); }} />
        )}
        {mode.t === 'edit' && <RecipeForm initial={mode.r} onSave={save} onCancel={() => setMode(recipes.some((r) => r.id === mode.r.id) ? { t: 'view', id: mode.r.id } : { t: 'list' })} />}
      </main>

      {drafts && (
        <Review drafts={drafts} onCancel={() => setDrafts(null)} onSave={(sel) => {
          setRecipes((a) => [...a, ...sel.map((d) => newRecipe({ title: d.title, category: d.category, ingredients: d.ingredients, method: d.method, baking: d.baking, author: d.author }))]);
          toast(`${sel.length} ricette salvate.`);
          setDrafts(null);
        }} />
      )}
      {busy && <div className="busy">⏳ {busy}</div>}
      {msg && <div className="toast">{msg}</div>}
      <input ref={fileRef} hidden type="file" multiple accept="application/pdf,image/*" onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
      <input ref={camRef} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
      <input ref={backupRef} hidden type="file" accept="application/json" onChange={(e) => { void importBackup(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}
