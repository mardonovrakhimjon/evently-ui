# Evently UI — Tadbirlarni Boshqarish Platformasi (Frontend)

> **Zamonaviy, Color-Rich Dizayn · REST API Client · Glassmorphism & Vibrant Gradients**  
> Ushbu interfeys [postman/evently.postman_collection.json](file:///C:/Users/user/NT/evently/postman/evently.postman_collection.json) to'plamidagi barcha REST API endpointlari va biznes qoidalari (BR-1 … BR-10) asosida to'liq yaratilgan.

---

## 🎨 Vizual va Dizayn Xususiyatlari (Colour Rich)

- **Color-Rich Gradients:** Har bir tadbir turi uchun alohida yorqin gradientlar (Masterklass uchun Amber/Gold, Konferensiya uchun Ocean Blue, Vorkshop uchun Emerald Green, Seminar uchun Electric Purple).
- **Glassmorphism & Glow:** Qorong'u (Dark Slate) fon ustida xira shisha (backdrop-blur) kartalari, neon aksentlar va jonli soyalar.
- **Micro-Interactions:** Dinamik progress-bar (band qilingan joylar sig'imi), hover animatsiyalari, interaktiv Toast xabarnomalar.
- **Responsive Layout:** Mobil, planshet va kompyuter ekranlariga to'liq moslashuvchan.

---

## 🚀 Loyihani Ishga Tushirish

Frontend loyihasi hech qanday og'ir qurilmalar yoki murakkab build talab qilmaydi. Quyidagi usullardan biri orqali ishga tushirishingiz mumkin:

### 1-usul: Node / npx orqali (Tavsiya etiladi)
```bash
cd C:\Users\user\NT\evently-ui
npx serve -s . -l 3000
```
So'ng brauzerda oching: [http://localhost:3000](http://localhost:3000)

### 2-usul: Python orqali
```bash
cd C:\Users\user\NT\evently-ui
python -m http.server 3000
```
So'ng brauzerda oching: [http://localhost:3000](http://localhost:3000)

### 3-usul: To'g'ridan-to'g'ri brauzerda ochish
`C:\Users\user\NT\evently-ui\index.html` faylini istalgan brauzerda 2 marta bosib ochish mumkin.

---

## ⚡ Imkoniyatlar va Postman To'plami Integratsiyasi

| Modul | Endpointlar | UI Imkoniyati |
| --- | --- | --- |
| **Auth** | `POST /auth/login/`, `POST /auth/register/`, `GET/PATCH /auth/me/` | Kirish, ro'yxatdan o'tish, profilni tahrirlash, test hisoblar bilan 1-click to'ldirish |
| **Tadbirlar** | `GET /events/`, `GET /events/{id}/` | Jonli qidiruv, tadbir turi, holati va sanasi bo'yicha filtrlash, sahifalash (Pagination) |
| **Ro'yxatdan o'tish** | `POST /events/{id}/register/`, `POST /events/{id}/unregister/` | 1 bosishda yozilish / chiqish, takroriy yozilish (BR-1) va to'lgan tadbir (BR-2) xatoliklarini rangli toastda ko'rsatish |
| **Mening Ro'yxatlarim** | `GET /me/registrations/` | Foydalanuvchining o'z chiptalari, faol va bekor qilingan statuslar |
| **Admin Panel** | `POST /events/`, `PATCH /events/{id}/`, `POST /events/{id}/close/`, `DELETE /events/{id}/`, `GET /events/{id}/participants/` | Yangi tadbir yaratish, tahrirlash, muddatidan oldin yopish, o'chirish, qatnashuvchilar ro'yxatini ko'rish |
| **Telegram Bot** | `POST /telegram/link/` | Telegram bot bilan xavfsiz bog'lanish havolasi va bir martalik token generatsiyasi |

---

## 🔑 Test Hisob Ma'lumotlari

Tizimni sinash uchun kirish modalida avtomatik to'ldirish tugmalari mavjud:
- **Admin**: `admin@example.com` / `Admin123!` (Barcha CRUD va boshqaruv ruxsatlari)
- **Foydalanuvchi**: `testuser@example.com` / `User12345!` (Tadbirlarga yozilish, o'z chiptalarini ko'rish)

---

## 📁 Tuzilma

```
evently-ui/
├── index.html        # Asosiy Single Page Application
├── css/
│   └── styles.css    # Color-rich mavzu, glassmorphism va animatsiyalar
├── js/
│   ├── api.js        # Postman Collection ga to'liq moslashtirilgan API xizmati
│   └── app.js        # Reaktiv holat boshqaruvi, modallar va render mantiqi
├── package.json      # Loyiha ma'lumotlari va skriptlar
└── README.md         # Foydalanish qo'llanmasi
```
