# SmartPOS Demo

Ye folder original project ka standalone demo clone hai. Isme Apps Script aur Google Sheets ka pura setup bhi included hai.

## Demo run karein

```bash
npm install
npm run dev
```

`.env.local` na hone par UI demo customers, services, bills, dues, works, enquiries aur expenses ke dummy data se chalegi. Data sirf browser mein rahega.

## Client ki Google Sheet baad mein connect karein

1. `apps-script/Code.gs` ko client ke Google account mein deploy karein—complete steps [SHEETS-SETUP.md](SHEETS-SETUP.md) mein hain.
2. `.env.example` ko copy karke `.env.local` banayein.
3. Client ke deployment ka URL aur token add karein:

```env
VITE_SHEETS_URL=https://script.google.com/macros/s/.../exec
VITE_SHEETS_TOKEN=client-secret-token
```

4. `npm run dev` restart karein, ya deploy se pehle `npm run build` karein.

URL add hote hi dummy data Google Sheet mein nahi jayega; project seedha client ki configured Sheets use karega.
