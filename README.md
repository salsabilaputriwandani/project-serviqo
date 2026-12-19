# ServiQo Terhubung Database Laragon — Penyelarasan v2

Alur aplikasi tetap lokal:

```text
Frontend admin/customer/teknisi
        -> backend http://localhost:3000
        -> database MySQL Laragon bernama serviqo
```

Desain visual dan halaman login tidak diubah. File `data_dummy.js` di folder
utama berfungsi sebagai penghubung frontend ke backend, bukan penyimpan data
dummy. Data utama dibaca dan disimpan ke database Laragon.

## Isi folder

- `admin/` — 14 halaman admin
- `customer/` — 14 halaman customer
- `teknisi/` — 13 halaman teknisi
- `backend/` — backend Node.js di `localhost:3000`
- `database/database_serviqo_laragon.sql` — SQL instalasi baru, 19 tabel
- `database/migrasi_penyelarasan_v2.sql` — migrasi aman untuk database lama
- `data_dummy.js` — penghubung frontend ke backend
- `uploads/` — foto perangkat, foto kerusakan, foto profil/logo, dan bukti pembayaran
- `PANDUAN-GOOGLE-LOGIN.md` — cara membuat dan memasang Google Client ID

## Pembaruan dari paket lama tanpa menghapus database

Paket lama di laptop berada di folder Downloads. Database Laragon yang sudah
berisi data **tidak perlu dihapus dan tidak perlu diimpor ulang**.

1. Hentikan backend lama dengan `Ctrl+C` pada terminal yang menjalankan
   `npm start`.
2. Ekstrak ZIP v2.
3. Ganti folder lama `ServiQo-Terhubung-Database` dengan folder hasil ekstrak
   v2, atau salin isi folder v2 menimpa isi folder lama.
4. Bila folder lama mempunyai `backend/.env`, pertahankan file itu. Bila
   `uploads/` lama berisi foto/bukti pembayaran, pertahankan isi folder itu.
5. Jalankan Laragon **Start All**.
6. Di HeidiSQL, jalankan `database/migrasi_penyelarasan_v2.sql` satu kali.
   File migrasi aman dijalankan lebih dari satu kali dan tidak menghapus data.
   Backend v2 juga memeriksa kolom migrasi yang sama saat mulai.
7. Buka folder v2 di VS Code, lalu pada terminal:

```powershell
cd backend
npm install
npm start
```

8. Buka `http://localhost:3000`.

Jangan menjalankan SQL instalasi baru di atas database lama yang sudah berisi
data, kecuali memang ingin membuat database baru. Untuk pembaruan, gunakan
file migrasi.

## Instalasi baru

1. Buka Laragon, klik **Start All**.
2. Klik **Database** untuk membuka HeidiSQL.
3. Pilih **File > Load SQL file**.
4. Pilih `database/database_serviqo_laragon.sql`.
5. Jalankan dengan **F9**.
6. Buka folder ini di VS Code dan jalankan backend:

```powershell
cd backend
npm install
npm start
```

7. Buka `http://localhost:3000`.

Bila database `serviqo` lama sudah ada dengan struktur berbeda, cadangkan atau
ganti namanya dulu sebelum instalasi baru. SQL instalasi tidak menghapus
database lama.

Backend juga dapat menyala otomatis saat folder dibuka di VS Code bila VS Code
meminta izin automatic tasks dan kamu memilih **Allow**.

Akun awal memakai username/email dan password dummy dari ZIP. Password di
database tersimpan sebagai hash bcrypt, bukan teks biasa.

## Pengaturan database

Pengaturan bawaan Laragon:

```text
Host     : localhost
Port     : 3306
User     : root
Password : kosong
Database : serviqo
```

Bila password MySQL Laragon pernah diubah, salin `backend/.env.example` menjadi
`backend/.env`, lalu isi `DB_PASSWORD` dan `JWT_SECRET`. Backend membaca file
`backend/.env` itu saat mulai; restart backend setelah mengubahnya.

## Login Google customer

Login Google hanya untuk customer dan memakai tombol lama di halaman login
customer. Buat OAuth Client ID tipe **Web application** di Google Cloud
Console, tambahkan Authorized JavaScript origins
`http://localhost:3000` dan `http://127.0.0.1:3000`, lalu isi Client ID pada
`backend/.env`:

```text
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
```

Tidak perlu Authorized redirect URI untuk popup Google Identity Services.
Client ID boleh dibagikan untuk pemasangan; **Client Secret tidak dibutuhkan
dan jangan dikirim ke siapa pun**. Langkah lengkap, termasuk OAuth consent
screen dan Test users, ada di `PANDUAN-GOOGLE-LOGIN.md`.

## Hasil penyelarasan v2

- Dashboard dan laporan admin dihitung dari tiket serta pembayaran database;
  tidak ada angka contoh atau angka acak.
- Produk, layanan, rekening pembayaran, informasi service center, stok, dan
  konfigurasi chatbot dibaca dari database. Keadaan kosong ditampilkan apa
  adanya.
- Estimasi kosong ditampilkan sebagai “Belum ada estimasi”, bukan ditebak dari
  keluhan.
- Lupa password tiga role memakai token pada tabel `password_reset_tokens`.
  Database hanya menyimpan hash token dan token berlaku 30 menit.
- Tabel `notifikasi` diisi backend untuk tiket, perubahan status/persetujuan,
  pembayaran, pengadaan, dan chat. Lonceng membaca notifikasi pengguna yang
  sedang login dan menandai notifikasi yang diklik sebagai sudah dibaca.
- Pengaturan notifikasi disimpan ke `pengaturan_pengguna`.
- Tambah pelanggan/teknisi oleh admin meminta username dan password awal.
- Tambah stok meminta harga.
- Admin dapat menyetujui/menolak pengajuan suku cadang dan memverifikasi
  pembayaran dari halaman yang sudah ada.
- Chat customer/admin dan omnichannel dibaca dari `chat_threads` dan
  `chat_messages`, bukan percakapan contoh.
- Simulasi chatbot admin disimpan pada thread khusus di tabel chat yang sama,
  sehingga jumlah tabel tetap 19.

## Batasan yang masih ada

- Tabel `rekening_bank` masih kosong karena nomor rekening resmi belum
  diketahui. Halaman pembayaran akan menolak pengiriman bukti dan menampilkan
  pesan bahwa rekening tujuan belum diisi admin sampai tabel itu diisi.
- Tombol Google customer aktif setelah `GOOGLE_CLIENT_ID` asli dipasang di
  `backend/.env` dan backend direstart. Tanpa Client ID, tombol menampilkan
  pesan bahwa konfigurasi belum dipasang. Login email/username dan password
  tetap tersedia.
- Lupa password saat ini adalah alur lokal: token ditampilkan oleh halaman
  karena layanan email belum dipasang. Alur ini belum membuktikan kepemilikan
  email, jadi belum aman dipakai sebagai lupa password publik di internet.
- Chatbot adalah simulasi berbasis aturan lokal, bukan AI nyata. Jawabannya
  memakai data layanan, service center, dan tiket dari database bila tersedia.
- Jangan membuka halaman hanya dengan klik dua kali file HTML. Buka melalui
  `http://localhost:3000` agar frontend dapat mengambil data dari backend.

## Catatan keamanan dan alur v2

- Data bootstrap dibatasi sesuai role login.
- Diagnosis lengkap mengirim tiket ke status **Menunggu Persetujuan**. QC lulus mengubah status menjadi **Siap** (siap diambil), bukan langsung Selesai.
- Migrasi v2 juga menambahkan kolom foto kerusakan tiket bila belum ada, tanpa menghapus data lama.
