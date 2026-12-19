# Update nama file ServiQo

Perubahan nama:

- `data_dummy.js` menjadi `koneksi_api.js`
- `database/database_serviqo_laragon.sql` menjadi `database/database_serviqo.sql`
- `database/migrasi_penyelarasan_v2.sql` menjadi `database/update_database.sql`

Komentar di file penghubung dan database juga dibuat lebih singkat.
Logika aplikasi dan struktur database tidak berubah.

## Cara pasang

1. Hentikan backend dengan `Ctrl+C`.
2. Ekstrak ZIP update.
3. Salin isi folder `ServiQo-Terhubung-Database` dari ZIP ke folder project
   lama dan pilih timpa file.
4. Jangan hapus `backend/.env` dan isi folder `uploads`.
5. Hapus tiga file lama berikut dari folder project:

```text
data_dummy.js
database/database_serviqo_laragon.sql
database/migrasi_penyelarasan_v2.sql
```

6. Pastikan Laragon sudah **Start All**.
7. Jalankan backend lagi:

```powershell
cd backend
npm start
```

8. Buka `http://localhost:3000`, lalu cek login customer, admin, dan teknisi.
9. Jika sudah benar, commit dan push:

```powershell
git add -A
git commit -m "Rapikan nama file koneksi dan database"
git push origin main
```

Database Laragon tidak perlu diimpor ulang untuk update nama file ini.
