export const CATEGORIES = [
  'pasticceria', 'dolci e dolci lievitati', 'panificazione', 'pasta fresca', 'biscotti',
  'dolci da colazione', 'glasse e ganache', 'gelato', 'gastronomia', 'cbt', 'pasticceria ial'
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Recipe {
  id: string;
  title: string;
  category: Category;
  ingredients: string[];
  method: string;
  baking: string;
  author: string;
  favorite: boolean;
  shared: boolean; // inviata al cloud quando si preme Sincronizza
  foreign?: boolean; // ricevuta da un altro account: sola lettura
  ownerUid?: string;
  ownerName?: string;
  updatedAt: number;
  pushedAt?: number; // updatedAt dell'ultima versione inviata al cloud
  deleted?: boolean;
}

export type Draft = Pick<Recipe, 'title' | 'category' | 'ingredients' | 'method' | 'baking' | 'author'> & {
  review?: string; // numeri o parole poco leggibili da ricontrollare
  similarTo?: string; // ricetta già presente con nome uguale
};

export function newRecipe(p: Partial<Recipe> = {}): Recipe {
  return {
    id: crypto.randomUUID(), title: '', category: 'pasticceria', ingredients: [], method: '', baking: '',
    author: '', favorite: false, shared: false, updatedAt: Date.now(), ...p
  };
}

export function sanitizeCategory(c: unknown): Category {
  const v = typeof c === 'string' ? c.trim().toLowerCase() : '';
  return (CATEGORIES as readonly string[]).includes(v) ? (v as Category) : 'pasticceria';
}
