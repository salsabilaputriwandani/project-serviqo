# Instruksi Pasang Update Login Google

Update ini hanya mengganti file codingan. Database Laragon tidak perlu dihapus,
diimpor ulang, atau dimigrasi lagi karena kolom `users.google_id` sudah ada.

1. Hentikan backend dengan `Ctrl+C` bila sedang berjalan.
2. Ekstrak `serviqo-google-login-update.zip`.
3. Salin isi folder hasil ekstrak `ServiQo-Terhubung-Database` menimpa folder
   ServiQo v2 yang sekarang dipakai.
4. Jangan menghapus folder `uploads` lama dan jangan menghapus `backend/.env`
   lama bila sudah ada. ZIP update ini tidak berisi `.env`, `node_modules`,
   atau foto/bukti pembayaran.
5. Buat Google Client ID mengikuti `PANDUAN-GOOGLE-LOGIN.md`.
6. Bila `backend/.env` belum ada, salin `backend/.env.example` menjadi
   `backend/.env`.
7. Isi baris berikut di `backend/.env` dengan Client ID kamu:

```text
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
```

8. Jalankan Laragon **Start All**.
9. Dari folder `backend`, jalankan:

```powershell
npm start
```

10. Buka `http://localhost:3000`, pilih **Login Customer**, lalu klik tombol
    Google lama.

Client ID boleh dibagikan untuk pemasangan. Client Secret tidak dibutuhkan
dan jangan dikirim ke siapa pun.
