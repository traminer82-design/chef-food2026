import type { Draft } from './types';
export async function importFiles(): Promise<{ drafts: Draft[]; failed: number }> {
  throw new Error('Anteprima: la lettura di PDF e foto è attiva solo nella versione pubblicata.');
}
