# Ricettario

Web app (PWA) per il quaderno di ricette: funziona offline, ricette salvate sul dispositivo,
importazione da PDF/foto con Gemini, sincronizzazione cloud opzionale tra account.

## Configurazione (una volta sola)

### 1. Firebase (gratis, piano Spark)
1. console.firebase.google.com → Aggiungi progetto (niente Analytics).
2. Authentication → Inizia → Google → abilita.
3. Firestore Database → Crea database (modalità produzione, regione europe-west).
4. Firestore → Regole → incolla `firestore.rules` (metti le email del team) → Pubblica.
5. Impostazioni progetto → Le tue app → Web (`</>`) → copia `apiKey`, `projectId`, `appId`.

### 2. Vercel
Variabili d'ambiente: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`,
`GEMINI_API_KEY`, `ALLOWED_EMAILS`. Dopo il primo deploy aggiungi `xxx.vercel.app` in
Firebase → Authentication → Impostazioni → Domini autorizzati.

## Uso
- Le ricette restano sul dispositivo. **Condividi con il team** le ricette da inviare al cloud.
- **Sincronizza**: invia le tue condivise e scarica quelle degli altri (e dei tuoi altri dispositivi).
- Menu ⋯ → **Salva backup** per avere sempre una copia in un file.

## Locale
`npm install && npm run dev` (l'importazione AI funziona solo su Vercel o con `vercel dev`).
