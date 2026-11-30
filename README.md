# HTML2MEDIA

HTML/CSS/JavaScript → MP4 dan MP3.

## Arsitektur
- `frontend`: Next.js 14, deploy ke Vercel.
- `backend`: Express + Playwright Chromium + FFmpeg, deploy ke server Docker (misalnya Render/Railway/VPS).

## 1. Jalankan backend lokal
```bash
cd backend
npm install
npx playwright install chromium
npm start
```
Backend berjalan di `http://localhost:4000`.

## 2. Jalankan frontend
Buka terminal baru:
```bash
cd frontend
npm install
```
Buat `.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```
Lalu:
```bash
npm run dev
```
Buka `http://localhost:3000`.

## 3. Deploy
1. Push folder proyek ini ke GitHub.
2. Deploy `backend` sebagai Docker Web Service. Root directory: `backend`.
3. Setelah backend aktif, catat URL HTTPS backend.
4. Deploy `frontend` ke Vercel. Root directory: `frontend`.
5. Tambahkan environment variable Vercel:
   `NEXT_PUBLIC_API_URL=https://URL-BACKEND-KAMU`
6. Redeploy frontend.

## Catatan penting
- MP4 direkam dari browser Chromium menggunakan Playwright, lalu dikonversi FFmpeg.
- MP3 direkam dari audio Web Audio API dan elemen audio/video yang dapat ditangkap browser. Audio dari sumber eksternal yang memblokir akses atau tidak dapat diputar otomatis mungkin tidak ikut terekam.
- HTML tidak boleh mengakses file server atau menjalankan perintah sistem. Jangan gunakan layanan ini untuk HTML yang tidak dipercaya tanpa sandbox, batas durasi, dan pembatasan jaringan tambahan.
- Versi awal ini membatasi HTML 1 MB dan durasi 30 detik. Untuk layanan publik, tambahkan autentikasi, antrean pekerjaan, rate limit, dan pembatasan penggunaan.
- 
