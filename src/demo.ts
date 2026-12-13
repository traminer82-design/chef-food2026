import { newRecipe, type Recipe } from './types';

const t = Date.now();
export const DEMO: Recipe[] = [
  newRecipe({ id: 'd1', title: 'Cornetti all’italiana', category: 'dolci e dolci lievitati', favorite: true, shared: true, updatedAt: t,
    ingredients: ['[Biga] 300 g Farina W320', '[Biga] 135 g Acqua', '[Biga] 3 g Lievito di birra', '[Impasto] 700 g Farina W320', '[Impasto] 160 g Zucchero', '[Impasto] 150 g Uova', '[Impasto] 14 g Sale', '[Impasto] 200 g Latte', '[Sfogliatura] 350 g Burro 82% MG'],
    baking: '170°C per 18 min, valvola chiusa, poi 2 min aperta',
    method: 'Biga\nImpastare gli ingredienti della biga e lasciare maturare 16 ore a 18°C.\n\nImpasto\nUnire biga e ingredienti, impastare fino a incordatura. Temperatura finale 24°C. Riposo 30 minuti, poi in frigo a 4°C per 12 ore.\n\nSfogliatura\n3 pieghe a 3 con il burro in lastra. Riposo 30 minuti in frigo tra una piega e l’altra.\n\nFormatura\nStendere a 4 mm, tagliare i triangoli e arrotolare. Lievitazione 4 ore a 27°C, 80% di umidità.' }),
  newRecipe({ id: 'd2', title: 'Crema pasticciera', category: 'pasticceria', updatedAt: t,
    ingredients: ['500 g Latte intero', '120 g Tuorli', '125 g Zucchero', '40 g Amido di mais', '1 Bacca di vaniglia'],
    method: 'Scaldare il latte con la vaniglia.\n\nMontare tuorli, zucchero e amido, versare il latte caldo e cuocere a 85°C.\n\nRaffreddare in abbattitore.' }),
  newRecipe({ id: 'd3', title: 'Crema pasticciera — IAL', author: 'IAL', category: 'pasticceria ial', updatedAt: t,
    ingredients: ['1000 g Latte intero', '200 g Tuorli', '250 g Zucchero', '80 g Amido di mais', '2 g Vaniglia'],
    method: 'Bollire il latte, versare sulla massa di tuorli e zucchero, portare a 85°C e raffreddare subito.' }),
  newRecipe({ id: 'd4', title: 'Crema pasticciera (Variante 2)', category: 'pasticceria', updatedAt: t,
    ingredients: ['500 g Latte intero', '100 g Panna', '110 g Tuorli', '120 g Zucchero', '45 g Amido di mais'],
    method: 'Versione più ricca con panna, cottura a 85°C.' }),
  newRecipe({ id: 'd5', title: 'Frolla', category: 'pasticceria', favorite: true, updatedAt: t,
    ingredients: ['500 g Farina 00', '250 g Burro', '200 g Zucchero a velo', '100 g Uova', '1 Limone, scorza'],
    baking: '170°C per 20 min', method: 'Sabbiare farina e burro, aggiungere zucchero e uova, riposo 12 ore in frigo.' }),
  newRecipe({ id: 'd6', title: 'Panettone tradizionale — Marco', author: 'Marco', category: 'dolci e dolci lievitati', foreign: true, shared: true, ownerName: 'Marco', updatedAt: t,
    ingredients: ['[Primo impasto] 730 g Farina W380', '[Primo impasto] 300 g Zucchero', '[Primo impasto] 220 g Tuorli', '[Secondo impasto] 270 g Burro', '[Secondo impasto] 600 g Uvetta'],
    baking: '165°C per 50 min', method: 'Ricetta ricevuta da un altro account: in sola lettura, con il pulsante “Copia nelle mie ricette”.' })
];
