import type { User } from 'firebase/auth';
import { Timestamp, collection, doc, getDocs, orderBy, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { sanitizeCategory, type Recipe } from './types';

export interface SyncResult { recipes: Recipe[]; lastPull: number; sent: number; received: number }

/**
 * Sincronizza: 1) invia le tue ricette condivise nuove/modificate; 2) scarica quelle nuove degli altri
 * (e dei tuoi altri dispositivi). Le ricette non condivise non lasciano mai il dispositivo.
 */
export async function syncRecipes(local: Recipe[], user: User, lastPull: number): Promise<SyncResult> {
  if (!db) throw new Error('Cloud non configurato.');
  const me = user.uid;
  const name = user.displayName || user.email || 'Utente';

  // 1) invio
  const dirty = local.filter((r) => !r.foreign && (r.shared || r.pushedAt) && r.updatedAt > (r.pushedAt || 0));
  for (let i = 0; i < dirty.length; i += 400) {
    const batch = writeBatch(db);
    for (const r of dirty.slice(i, i + 400)) {
      batch.set(doc(db, 'recipes', r.id), {
        ownerUid: me, ownerName: name, title: r.title, category: r.category, ingredients: r.ingredients,
        method: r.method, baking: r.baking, author: r.author, updatedAt: r.updatedAt,
        deleted: Boolean(r.deleted || !r.shared), syncedAt: serverTimestamp()
      });
    }
    await batch.commit();
  }
  const pushed = new Set(dirty.map((r) => r.id));
  const byId = new Map<string, Recipe>();
  for (const r of local) {
    if (pushed.has(r.id)) {
      if (r.deleted) continue; // cancellazione già comunicata: si può eliminare davvero
      byId.set(r.id, { ...r, pushedAt: r.updatedAt });
    } else byId.set(r.id, r);
  }

  // 2) ricezione
  const q = query(collection(db, 'recipes'), where('syncedAt', '>', Timestamp.fromMillis(lastPull)), orderBy('syncedAt'));
  const snap = await getDocs(q);
  let received = 0;
  let maxSync = lastPull;
  snap.forEach((d) => {
    const x = d.data();
    const ts = (x.syncedAt as Timestamp | null)?.toMillis?.() ?? 0;
    maxSync = Math.max(maxSync, ts);
    const cur = byId.get(d.id);
    if (cur && cur.updatedAt >= x.updatedAt) return;
    if (x.deleted) {
      if (cur) { byId.delete(d.id); received++; }
      return;
    }
    const mine = x.ownerUid === me;
    byId.set(d.id, {
      id: d.id, title: x.title, category: sanitizeCategory(x.category), ingredients: x.ingredients || [],
      method: x.method || '', baking: x.baking || '', author: x.author || '', favorite: cur?.favorite ?? false,
      shared: true, foreign: !mine, ownerUid: x.ownerUid, ownerName: x.ownerName, updatedAt: x.updatedAt,
      pushedAt: mine ? x.updatedAt : undefined
    });
    received++;
  });

  return {
    recipes: [...byId.values()],
    lastPull: maxSync > lastPull ? Math.max(lastPull, maxSync - 2000) : lastPull,
    sent: dirty.length,
    received
  };
}
