# Panduan Login Google Customer ServiQo

Login Google hanya untuk **customer**. Desain tombol Google lama tetap dipakai.
Arsitektur tetap lokal:

```text
Frontend http://localhost:3000
  -> backend http://localhost:3000
  -> database Laragon serviqo
```

Yang dibutuhkan hanya **Client ID**. Client ID aplikasi web memang dipakai di
browser, jadi boleh diberikan ke orang yang membantu memasang. **Client Secret
tidak dibutuhkan dan jangan dikirim ke siapa pun.**

## 1. Buat Client ID di Google Cloud Console

1. Buka <https://console.cloud.google.com/> dan login dengan akun Google kamu.
2. Buat project baru, misalnya `ServiQo`, atau pilih project yang sudah ada.
3. Buka **APIs & Services > OAuth consent screen**.
4. Pilih **External**, lalu isi nama aplikasi `ServiQo`, email dukungan, dan
   email kontak developer. Simpan sampai selesai.
5. Bila status aplikasi masih **Testing**, tambahkan email Google yang akan
   dipakai demo ke **Test users**. Tanpa ini Google dapat menolak login.
6. Buka **APIs & Services > Credentials**.
7. Klik **Create credentials > OAuth client ID**.
8. Pada **Application type**, pilih **Web application**.
9. Beri nama, misalnya `ServiQo Lokal`.
10. Pada **Authorized JavaScript origins**, tambahkan dua alamat ini:

```text
http://localhost:3000
http://127.0.0.1:3000
```

11. **Authorized redirect URIs boleh dikosongkan.** ServiQo memakai popup
    Google Identity Services, bukan redirect.
12. Klik **Create**, lalu salin **Client ID** yang berakhiran
    `.apps.googleusercontent.com`.

Jangan menyalin atau mengirim **Client Secret**. ServiQo tidak memakainya.

## 2. Pasang Client ID di laptop

1. Hentikan backend dengan `Ctrl+C` bila sedang berjalan.
2. Buka folder `backend`.
3. Bila belum ada file `.env`, salin `.env.example` menjadi `.env`.
4. Buka `backend/.env`, lalu isi baris ini dengan Client ID kamu:

```text
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
```

5. Simpan file. Jangan mengubah pengaturan database yang sudah benar.
6. Jalankan backend lagi dari folder `backend`:

```powershell
npm start
```

7. Buka `http://localhost:3000`, pilih **Login Customer**, lalu klik tombol
   Google yang sudah ada.

Bila halaman dibuka dari `http://127.0.0.1:3000`, origin kedua di atas membuat
alamat itu juga diterima Google.

## Cara kerja akun

- Backend memeriksa ID token langsung ke kunci publik Google, termasuk
  Client ID tujuan, penerbit, masa berlaku, dan email terverifikasi.
- Bila `google_id` sudah ada, customer langsung masuk.
- Bila email Google sama dengan email customer lama, akun lama dihubungkan ke
  Google dan tiket lamanya tetap ada.
- Bila belum ada akun, backend membuat customer baru dan pengaturan
  notifikasinya. Nomor HP awal kosong dan dapat dilengkapi di profil.
- Bila email Google milik admin atau teknisi, login Google ditolak. Admin dan
  teknisi tetap login dengan username/email dan password.
- Password customer baru hasil login Google dibuat acak dan tidak diketahui.
  Customer tetap dapat memakai login Google; bila ingin password biasa, gunakan
  alur lupa password yang tersedia.

## Bila belum bisa login

- Pesan `GOOGLE_CLIENT_ID belum dipasang`: periksa `backend/.env`, lalu restart
  backend.
- Error `origin_mismatch`: alamat browser belum sama dengan Authorized
  JavaScript origins. Untuk demo gunakan persis `http://localhost:3000`.
- Error aplikasi belum terverifikasi atau akses ditolak saat status Testing:
  tambahkan email demo sebagai Test user, atau selesaikan publikasi OAuth
  consent screen.
- Prompt tidak muncul: izinkan pop-up untuk `localhost`, lalu klik tombol
  Google lagi.
