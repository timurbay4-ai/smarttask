# SmartTask

SmartTask kundalik vazifalarni rejalashtirish uchun o‘zbek tilidagi statik web-ilova. Vazifaga nom, tavsif, muddat va muhimlik darajasi berish mumkin. Panelda qidiruv, holat filtrlari va bajarilish statistikasi mavjud. Yorug‘ va tungi rejimlarni almashtirish mumkin.

## Lokal ishga tushirish

Loyiha papkasida quyidagi buyruqni bajaring va brauzerda `http://127.0.0.1:8765/` manzilini oching.

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

`index.html` sahifani tuzadi, `styles.css` interfeysni shakllantiradi, `app.js` vazifalar bilan ishlaydi. Ilova zamonaviy brauzerda ishlaydi. Paket o‘rnatish yoki kodni yig‘ish talab etilmaydi.

## GitHub Pages

Fayllar `main` tarmog‘ining ildizida saqlanadi. GitHub’dagi **Settings → Pages → Build and deployment** bo‘limida **Deploy from a branch**, `main` va `/(root)` ni tanlang. GitHub Actions’dagi Pages ish oqimi e’lon qilish natijasini ko‘rsatadi.

## Ma’lumotlarni saqlash

Vazifalar va rejim tanlovi `localStorage` orqali brauzer profilida saqlanadi. Manzil, brauzer profili yoki qurilma almashsa, alohida ro‘yxat ochiladi. Sayt ma’lumotlarini tozalash shu profildagi vazifalarni o‘chiradi.
