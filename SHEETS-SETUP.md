# Google Sheets se connect karna (kal ke liye)

Abhi app **local mode** mein hai (data isi browser mein). Jaise hi neeche ke 2 values `.env.local` mein dalenge, app apne aap Google Sheets se chalne lagegi. Code mein kuch badalna nahi padega.

## Kaun si page kaun si sheet use karti hai

| Page | Spreadsheet | Kya karta hai |
|---|---|---|
| Customers | `customers` | list, add, edit, delete |
| Services & Rates | `services` | list, add, edit, delete |
| New Bill (POS) | `bills` | sirf naya bill create |
| Bill History | `bills` | list, delete |
| Pending Dues | `bills` | list, payment collect (update) |
| Pending Work / Pending Documents | `works` | pending bill work records, status, documents |
| College Form Records | `collegeForms` | student form list, add, edit, delete |
| Enquiry List | `enquiries` | list, add, edit, done, delete |
| Expenses & Finance | `expenses` | list, add, edit, delete |
| Profile & Invoice | `profile` | list, save |
| Dashboard | bills, works, customers, services, expenses | sirf padhta hai |
| Reports | bills, expenses | sirf padhta hai |

Koi bhi page apni sheet ke alawa kisi aur sheet ko call nahi karta. (POS ke liye service list is device par cache hoti hai, isliye POS services sheet ko call nahi karta.)

## Steps

0. Google Drive mein ek **private folder** banayein, jaise `SmartPOS Documents` (customers ki photos/PDF yahin jayengi). Folder kholkar URL ke aakhir ka `/folders/<ID>` wala **Folder ID** copy karein. Folder ko kisi ke saath share na karein.
1. Google Drive mein **8 nayi spreadsheets** banayein: `SmartPOS Customers`, `SmartPOS Services`, `SmartPOS Bills`, `SmartPOS Works`, `SmartPOS Enquiries`, `SmartPOS Expenses`, `SmartPOS College Forms`, `SmartPOS Profile`. Khali chhod dein: header row app/script khud bana dega.
2. Har spreadsheet ka **ID** copy karein (URL mein `/d/` aur `/edit` ke beech ka lamba text).
3. Kisi bhi ek spreadsheet mein **Extensions → Apps Script** kholein. Pura code hata kar [apps-script/Code.gs](apps-script/Code.gs) ka code paste karein.
4. Code ke upar:
   - `TOKEN` mein ek lamba random secret likhein (jaise 30+ akshar).
   - `SPREADSHEETS` mein aath IDs paste karein.
   - `DRIVE_FOLDER_ID` mein step 0 wala Folder ID paste karein.
5. **Deploy → New deployment → Web app**: *Execute as: Me*, *Who has access: Anyone* → Deploy. Pehli baar Google permission maangega (Sheets **aur Drive** dono), Allow karein. Agar "Google hasn't verified this app" aaye to *Advanced → Go to project (unsafe)* par jayein: yeh aapka apna script hai.
6. Milne wala **Web app URL** (`.../exec` se khatam) copy karein. Browser mein kholne par "SmartPOS API is running" dikhna chahiye.
7. Project folder mein `.env.local` file banayein ([.env.example](.env.example) se copy karke):
   ```
   VITE_SHEETS_URL=<web app URL>
   VITE_SHEETS_TOKEN=<wahi TOKEN jo script mein dala>
   ```
8. `npm run dev` dobara chalayein. Ab har page ke upar "🟢 Connected to Google Sheet" dikhega.
9. Sheet connect hone ke baad client ke services aur records add karein. Demo data automatic Google Sheet mein copy nahi hota.

Script mein code badalne par: Deploy → **Manage deployments → Edit → New version** karna padta hai, warna purana code chalta rahega.

## Dhyan rakhein

- **Token browser ke code mein dikhta hai.** `VITE_` wale values app ke saath download hote hain, isliye yeh setup sirf dukaan ke apne use ke liye theek hai. Website ko public internet par khulla rakhna ho to token ke badle ek chhota backend lagana chahiye. Bata dijiye, kar dunga.
- **Photos Google Drive mein jaati hain, sheet mein nahi.** Work order ki photos/PDF private Drive folder mein save hoti hain; `works` sheet ke `files` column mein sirf unki Drive ID aur naam rehta hai. Photo sirf app ke through (token ke saath) dikhti hai, Drive folder ka link kisi ko nahi milta. Har file max **3 MB**; photos upload se pehle apne aap chhoti ho jati hain (isliye mobile ki badi photo bhi chal jaati hai), PDF jyada badi ho to toast mein error aata hai.
- Jo photos local mode mein usi browser mein upload hui thin woh Drive mein apne aap nahi jaati; woh us browser mein dikhti rehti hain.
- Work order delete karne par uski photos Drive ke **Trash** mein chali jaati hain (30 din baad Google khud hata deta hai).
- **Bill number** (`SP-0001`...) script khud deta hai, isliye do device se bill banane par number nahi takrate.
- Sheet ke columns ki **order ya naam mat badlein** aur sheet ke andar rows manually delete karte waqt dhyan rakhein (pehla column `id` hai).
- Local mode ka purana data sheet mein apne aap nahi jata. Chahiye to batayein, import button bana dunga.
