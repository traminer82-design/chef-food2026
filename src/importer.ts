import type { Draft } from './types';
import { sanitizeCategory } from './types';

const MAX_DIM = 1800;

async function canvasToJpeg(c: HTMLCanvasElement): Promise<string> {
  let q = 0.8;
  let data = c.toDataURL('image/jpeg', q).split(',')[1];
  while (data.length > 900_000 && q > 0.45) {
    q -= 0.15;
    data = c.toDataURL('image/jpeg', q).split(',')[1];
  }
  return data;
}

async function photoToJpeg(file: File): Promise<string> {
  const bmp = await createImageBitmap(file); // rispetta l'orientamento EXIF
  const s = Math.min(1, MAX_DIM / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return canvasToJpeg(c);
}

async function* pdfPages(file: File): AsyncGenerator<string> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const v1 = page.getViewport({ scale: 1 });
    const scale = Math.min(3, MAX_DIM / Math.max(v1.width, v1.height));
    const vp = page.getViewport({ scale });
    const c = document.createElement('canvas');
    c.width = Math.round(vp.width);
    c.height = Math.round(vp.height);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
    yield await canvasToJpeg(c);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function callApi(images: string[], token: string): Promise<Draft[]> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch('/api/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ images })
    });
    const body = (await res.json().catch(() => ({}))) as { recipes?: Draft[]; error?: string };
    if (res.ok) return (body.recipes || []).map((r) => ({ ...r, category: sanitizeCategory(r.category) }));
    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < 3) {
      await sleep(4000 * (attempt + 1)); // limite richieste gratuito: si attende e si riprova
      continue;
    }
    throw new Error(body.error || `Errore ${res.status}`);
  }
}

/** Foto: una per richiesta. PDF: 2 pagine per richiesta (reggono anche scansioni grandi). */
export async function importFiles(
  files: File[],
  getToken: () => Promise<string>,
  onProgress: (msg: string) => void
): Promise<{ drafts: Draft[]; failed: number }> {
  const drafts: Draft[] = [];
  let failed = 0;
  let n = 0;
  const send = async (images: string[], label: string) => {
    onProgress(label);
    try {
      drafts.push(...(await callApi(images, await getToken())));
    } catch (e) {
      failed++;
      if (failed === 1 && drafts.length === 0 && /PIN|accedi|autorizzat|Sessione/i.test(String(e))) throw e;
      console.error(e);
    }
  };
  for (const f of files) {
    if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
      let buf: string[] = [];
      let page = 0;
      for await (const img of pdfPages(f)) {
        page++;
        buf.push(img);
        if (buf.length === 2) {
          await send(buf, `${f.name}: pagine ${page - 1}-${page}…`);
          buf = [];
        }
      }
      if (buf.length) await send(buf, `${f.name}: pagina ${page}…`);
    } else {
      n++;
      await send([await photoToJpeg(f)], `Foto ${n}: ${f.name}…`);
    }
  }
  return { drafts, failed };
}
