-- ============================================================================
-- Database ServiQo untuk Laragon (MySQL)
-- Dibuat 19 Desember 2026 berdasarkan ZIP admin, customer, teknisi, dan main.
--
-- Cara impor:
-- 1. Buka Laragon, lalu klik Start All.
-- 2. Klik Database untuk membuka HeidiSQL.
-- 3. Hubungkan ke MySQL Laragon (host localhost, port 3306, user root,
--    password kosong bila belum pernah diubah).
-- 4. Pilih menu File > Load SQL file, pilih file ini, lalu jalankan dengan F9.
--    Bila memakai phpMyAdmin di Laragon, pilih tab Import, pilih file ini,
--    lalu klik Go.
--
-- File ini membuat database `serviqo` dan 19 tabel.
-- PERHATIAN: bila database `serviqo` lama dengan struktur berbeda sudah ada,
-- cadangkan/ganti namanya dulu. File ini sengaja TIDAK menghapus database atau
-- tabel lama.
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `serviqo`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE `serviqo`;

-- 1. Akun admin, customer, dan teknisi
CREATE TABLE IF NOT EXISTS `users` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `kode_pengguna` VARCHAR(20) NOT NULL,
    `nama` VARCHAR(150) NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `no_hp` VARCHAR(20) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('admin', 'customer', 'teknisi') NOT NULL DEFAULT 'customer',
    `alamat` VARCHAR(255) DEFAULT NULL,
    `foto` LONGTEXT DEFAULT NULL,
    `google_id` VARCHAR(255) DEFAULT NULL,
    `spesialisasi` VARCHAR(100) DEFAULT NULL,
    `status_teknisi` ENUM('Aktif', 'Tidak Aktif') DEFAULT NULL,
    `maks_tugas` INT UNSIGNED NOT NULL DEFAULT 10,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `last_login_at` DATETIME DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_users_kode_pengguna` (`kode_pengguna`),
    UNIQUE KEY `uq_users_username` (`username`),
    UNIQUE KEY `uq_users_email` (`email`),
    UNIQUE KEY `uq_users_google_id` (`google_id`),
    KEY `idx_users_role_status` (`role`, `status_teknisi`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Token lupa password
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `expires_at` DATETIME NOT NULL,
    `used_at` DATETIME DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_password_reset_token_hash` (`token_hash`),
    KEY `idx_password_reset_user_expires` (`user_id`, `expires_at`),
    CONSTRAINT `fk_password_reset_user`
        FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Perangkat milik customer
CREATE TABLE IF NOT EXISTS `perangkat` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `customer_id` BIGINT UNSIGNED NOT NULL,
    `jenis` ENUM('Laptop', 'MacBook', 'PC / Komputer', 'Smartphone / Tablet', 'Printer / Lainnya') NOT NULL,
    `merek` VARCHAR(100) NOT NULL,
    `model` VARCHAR(150) NOT NULL,
    `imei_serial` VARCHAR(100) DEFAULT NULL,
    `warna` VARCHAR(50) DEFAULT NULL,
    `foto` LONGTEXT DEFAULT NULL,
    `catatan` TEXT DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_perangkat_imei_serial` (`imei_serial`),
    KEY `idx_perangkat_customer` (`customer_id`),
    CONSTRAINT `fk_perangkat_customer`
        FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tiket servis
CREATE TABLE IF NOT EXISTS `tiket_servis` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `no_tiket` VARCHAR(20) NOT NULL,
    `customer_id` BIGINT UNSIGNED NOT NULL,
    `perangkat_id` BIGINT UNSIGNED NOT NULL,
    `teknisi_id` BIGINT UNSIGNED DEFAULT NULL,
    `admin_pembuat_id` BIGINT UNSIGNED DEFAULT NULL,
    `sumber` ENUM('Web Customer', 'Admin', 'Telepon', 'WhatsApp', 'Instagram', 'Messenger') NOT NULL DEFAULT 'Web Customer',
    `keluhan` TEXT NOT NULL,
    `status` ENUM(
        'Tiket Baru',
        'Menunggu Konfirmasi',
        'Diagnosis',
        'Menunggu Persetujuan',
        'Menunggu Suku Cadang',
        'Dalam Perbaikan',
        'Quality Control',
        'Siap',
        'Selesai',
        'Dibatalkan'
    ) NOT NULL DEFAULT 'Tiket Baru',
    `prioritas` ENUM('Rendah', 'Sedang', 'Tinggi') NOT NULL DEFAULT 'Sedang',
    `diagnosis` TEXT DEFAULT NULL,
    `penyebab_kerusakan` TEXT DEFAULT NULL,
    `tindakan_diarahkan` TEXT DEFAULT NULL,
    `catatan_teknisi` TEXT DEFAULT NULL,
    `foto_kerusakan` VARCHAR(255) DEFAULT NULL,
    `estimasi_biaya` DECIMAL(12,2) DEFAULT NULL,
    `estimasi_waktu` VARCHAR(100) DEFAULT NULL,
    `status_persetujuan` ENUM('Belum Dikirim', 'Menunggu', 'Disetujui', 'Ditolak') NOT NULL DEFAULT 'Belum Dikirim',
    `alasan_penolakan` VARCHAR(255) DEFAULT NULL,
    `persetujuan_at` DATETIME DEFAULT NULL,
    `tanggal_masuk` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `tanggal_selesai` DATETIME DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_tiket_no_tiket` (`no_tiket`),
    KEY `idx_tiket_customer_status` (`customer_id`, `status`),
    KEY `idx_tiket_teknisi_status` (`teknisi_id`, `status`),
    KEY `idx_tiket_tanggal_masuk` (`tanggal_masuk`),
    CONSTRAINT `fk_tiket_customer`
        FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `fk_tiket_perangkat`
        FOREIGN KEY (`perangkat_id`) REFERENCES `perangkat` (`id`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `fk_tiket_teknisi`
        FOREIGN KEY (`teknisi_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT `fk_tiket_admin_pembuat`
        FOREIGN KEY (`admin_pembuat_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Riwayat perubahan status tiket
CREATE TABLE IF NOT EXISTS `riwayat_status_tiket` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tiket_id` BIGINT UNSIGNED NOT NULL,
    `user_pengubah_id` BIGINT UNSIGNED DEFAULT NULL,
    `status_sebelum` VARCHAR(50) DEFAULT NULL,
    `status_sesudah` VARCHAR(50) NOT NULL,
    `catatan` TEXT DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_riwayat_status_tiket_waktu` (`tiket_id`, `created_at`),
    CONSTRAINT `fk_riwayat_status_tiket`
        FOREIGN KEY (`tiket_id`) REFERENCES `tiket_servis` (`id`)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT `fk_riwayat_status_user`
        FOREIGN KEY (`user_pengubah_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Stok suku cadang
CREATE TABLE IF NOT EXISTS `suku_cadang` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `kode` VARCHAR(30) NOT NULL,
    `nama` VARCHAR(150) NOT NULL,
    `kategori` VARCHAR(100) NOT NULL,
    `stok` INT UNSIGNED NOT NULL DEFAULT 0,
    `harga` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_suku_cadang_kode` (`kode`),
    KEY `idx_suku_cadang_kategori` (`kategori`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Suku cadang yang dibutuhkan atau dipakai pada tiket
CREATE TABLE IF NOT EXISTS `detail_tiket_suku_cadang` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tiket_id` BIGINT UNSIGNED NOT NULL,
    `suku_cadang_id` BIGINT UNSIGNED DEFAULT NULL,
    `nama_komponen` VARCHAR(150) NOT NULL,
    `jumlah` INT UNSIGNED NOT NULL DEFAULT 1,
    `harga_satuan` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `ketersediaan` ENUM('Tersedia', 'Tidak Tersedia', 'Menunggu Pengadaan') NOT NULL DEFAULT 'Menunggu Pengadaan',
    `status_penggunaan` ENUM('Dibutuhkan', 'Terpasang', 'Dibatalkan') NOT NULL DEFAULT 'Dibutuhkan',
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_detail_tiket_suku_tiket` (`tiket_id`),
    KEY `idx_detail_tiket_suku_suku` (`suku_cadang_id`),
    CONSTRAINT `fk_detail_tiket_suku_tiket`
        FOREIGN KEY (`tiket_id`) REFERENCES `tiket_servis` (`id`)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT `fk_detail_tiket_suku_suku`
        FOREIGN KEY (`suku_cadang_id`) REFERENCES `suku_cadang` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Pengajuan pengadaan suku cadang oleh teknisi
CREATE TABLE IF NOT EXISTS `pengadaan_suku_cadang` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `kode_pengajuan` VARCHAR(30) NOT NULL,
    `tiket_id` BIGINT UNSIGNED NOT NULL,
    `detail_tiket_suku_cadang_id` BIGINT UNSIGNED DEFAULT NULL,
    `suku_cadang_id` BIGINT UNSIGNED DEFAULT NULL,
    `nama_komponen` VARCHAR(150) NOT NULL,
    `teknisi_id` BIGINT UNSIGNED NOT NULL,
    `admin_persetuju_id` BIGINT UNSIGNED DEFAULT NULL,
    `jumlah` INT UNSIGNED NOT NULL DEFAULT 1,
    `harga_satuan` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `total_harga` DECIMAL(12,2) GENERATED ALWAYS AS (`jumlah` * `harga_satuan`) STORED,
    `status` ENUM('Menunggu Persetujuan', 'Disetujui', 'Ditolak', 'Dibeli', 'Diterima') NOT NULL DEFAULT 'Menunggu Persetujuan',
    `tanggal_pengajuan` DATE NOT NULL,
    `tanggal_persetujuan` DATETIME DEFAULT NULL,
    `catatan` TEXT DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_pengadaan_kode` (`kode_pengajuan`),
    KEY `idx_pengadaan_status_tanggal` (`status`, `tanggal_pengajuan`),
    KEY `idx_pengadaan_tiket` (`tiket_id`),
    CONSTRAINT `fk_pengadaan_tiket`
        FOREIGN KEY (`tiket_id`) REFERENCES `tiket_servis` (`id`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `fk_pengadaan_detail`
        FOREIGN KEY (`detail_tiket_suku_cadang_id`) REFERENCES `detail_tiket_suku_cadang` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT `fk_pengadaan_suku`
        FOREIGN KEY (`suku_cadang_id`) REFERENCES `suku_cadang` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT `fk_pengadaan_teknisi`
        FOREIGN KEY (`teknisi_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `fk_pengadaan_admin`
        FOREIGN KEY (`admin_persetuju_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Quality Control, 8 pemeriksaan pada halaman teknisi
CREATE TABLE IF NOT EXISTS `quality_control` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tiket_id` BIGINT UNSIGNED NOT NULL,
    `teknisi_id` BIGINT UNSIGNED DEFAULT NULL,
    `layar_display` TINYINT(1) DEFAULT NULL,
    `keyboard_trackpad` TINYINT(1) DEFAULT NULL,
    `baterai_pengisian` TINYINT(1) DEFAULT NULL,
    `port_usb_typec` TINYINT(1) DEFAULT NULL,
    `speaker_audio` TINYINT(1) DEFAULT NULL,
    `webcam_mikrofon` TINYINT(1) DEFAULT NULL,
    `wifi_bluetooth` TINYINT(1) DEFAULT NULL,
    `suhu_kipas` TINYINT(1) DEFAULT NULL,
    `hasil` ENUM('Belum Dinilai', 'Lulus', 'Tidak Lulus') NOT NULL DEFAULT 'Belum Dinilai',
    `catatan` TEXT DEFAULT NULL,
    `diperiksa_at` DATETIME DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_quality_control_tiket` (`tiket_id`),
    CONSTRAINT `fk_quality_control_tiket`
        FOREIGN KEY (`tiket_id`) REFERENCES `tiket_servis` (`id`)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT `fk_quality_control_teknisi`
        FOREIGN KEY (`teknisi_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Rekening tujuan transfer
CREATE TABLE IF NOT EXISTS `rekening_bank` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `bank` VARCHAR(100) NOT NULL,
    `nomor_rekening` VARCHAR(50) NOT NULL,
    `atas_nama` VARCHAR(150) NOT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_rekening_bank_nomor` (`bank`, `nomor_rekening`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Pembayaran servis
CREATE TABLE IF NOT EXISTS `pembayaran_servis` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tiket_id` BIGINT UNSIGNED NOT NULL,
    `customer_id` BIGINT UNSIGNED NOT NULL,
    `rekening_bank_id` BIGINT UNSIGNED DEFAULT NULL,
    `bank_tujuan` VARCHAR(100) NOT NULL,
    `jumlah` DECIMAL(12,2) NOT NULL,
    `bukti_file` VARCHAR(255) DEFAULT NULL,
    `status` ENUM('Menunggu Verifikasi', 'Terverifikasi', 'Ditolak') NOT NULL DEFAULT 'Menunggu Verifikasi',
    `admin_verifikator_id` BIGINT UNSIGNED DEFAULT NULL,
    `tanggal_bayar` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `verified_at` DATETIME DEFAULT NULL,
    `catatan` TEXT DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_pembayaran_tiket_status` (`tiket_id`, `status`),
    KEY `idx_pembayaran_tanggal` (`tanggal_bayar`),
    CONSTRAINT `fk_pembayaran_tiket`
        FOREIGN KEY (`tiket_id`) REFERENCES `tiket_servis` (`id`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `fk_pembayaran_customer`
        FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `fk_pembayaran_rekening`
        FOREIGN KEY (`rekening_bank_id`) REFERENCES `rekening_bank` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT `fk_pembayaran_admin`
        FOREIGN KEY (`admin_verifikator_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Produk laptop yang ditampilkan ke customer
CREATE TABLE IF NOT EXISTS `produk` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(150) NOT NULL,
    `merek` VARCHAR(100) NOT NULL,
    `kategori` VARCHAR(100) NOT NULL DEFAULT 'Laptop',
    `deskripsi` TEXT DEFAULT NULL,
    `harga` DECIMAL(12,2) DEFAULT NULL,
    `keterangan_harga` VARCHAR(100) DEFAULT 'Hubungi untuk harga',
    `gambar` VARCHAR(255) DEFAULT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `urutan_tampil` INT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_produk_aktif_urutan` (`is_active`, `urutan_tampil`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Layanan servis yang ditampilkan ke customer
CREATE TABLE IF NOT EXISTS `layanan` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(150) NOT NULL,
    `deskripsi` TEXT DEFAULT NULL,
    `ikon` VARCHAR(50) DEFAULT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `urutan_tampil` INT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_layanan_nama` (`nama`),
    KEY `idx_layanan_aktif_urutan` (`is_active`, `urutan_tampil`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Percakapan customer/admin, termasuk omnichannel
CREATE TABLE IF NOT EXISTS `chat_threads` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `customer_id` BIGINT UNSIGNED DEFAULT NULL,
    `admin_id` BIGINT UNSIGNED DEFAULT NULL,
    `nama_kontak` VARCHAR(150) NOT NULL,
    `no_hp_kontak` VARCHAR(20) DEFAULT NULL,
    `email_kontak` VARCHAR(150) DEFAULT NULL,
    `channel` ENUM('Web', 'WhatsApp', 'Instagram', 'Messenger', 'Telepon') NOT NULL DEFAULT 'Web',
    `status` ENUM('Terbuka', 'Ditutup') NOT NULL DEFAULT 'Terbuka',
    `last_message_at` DATETIME DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_chat_threads_customer` (`customer_id`),
    KEY `idx_chat_threads_channel_status` (`channel`, `status`, `last_message_at`),
    CONSTRAINT `fk_chat_threads_customer`
        FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT `fk_chat_threads_admin`
        FOREIGN KEY (`admin_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Isi pesan chat
CREATE TABLE IF NOT EXISTS `chat_messages` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `thread_id` BIGINT UNSIGNED NOT NULL,
    `pengirim_id` BIGINT UNSIGNED DEFAULT NULL,
    `peran_pengirim` ENUM('customer', 'admin', 'teknisi', 'chatbot', 'sistem') NOT NULL,
    `isi` TEXT NOT NULL,
    `lampiran` VARCHAR(255) DEFAULT NULL,
    `is_read` TINYINT(1) NOT NULL DEFAULT 0,
    `read_at` DATETIME DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_chat_messages_thread_waktu` (`thread_id`, `created_at`),
    CONSTRAINT `fk_chat_messages_thread`
        FOREIGN KEY (`thread_id`) REFERENCES `chat_threads` (`id`)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT `fk_chat_messages_pengirim`
        FOREIGN KEY (`pengirim_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Notifikasi pengguna
CREATE TABLE IF NOT EXISTS `notifikasi` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `tiket_id` BIGINT UNSIGNED DEFAULT NULL,
    `tipe` ENUM('Tiket Baru', 'Update Status', 'Pesan Admin', 'Pengingat Pembayaran', 'Lainnya') NOT NULL DEFAULT 'Lainnya',
    `judul` VARCHAR(150) NOT NULL,
    `pesan` TEXT NOT NULL,
    `url` VARCHAR(255) DEFAULT NULL,
    `dedupe_key` VARCHAR(191) DEFAULT NULL,
    `is_read` TINYINT(1) NOT NULL DEFAULT 0,
    `read_at` DATETIME DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_notifikasi_user_read_waktu` (`user_id`, `is_read`, `created_at`),
    UNIQUE KEY `uq_notifikasi_dedupe` (`dedupe_key`),
    CONSTRAINT `fk_notifikasi_user`
        FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT `fk_notifikasi_tiket`
        FOREIGN KEY (`tiket_id`) REFERENCES `tiket_servis` (`id`)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Pengaturan notifikasi, bahasa, dan zona waktu pengguna
CREATE TABLE IF NOT EXISTS `pengaturan_pengguna` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `notif_tiket_baru` TINYINT(1) NOT NULL DEFAULT 1,
    `notif_update_status` TINYINT(1) NOT NULL DEFAULT 1,
    `notif_pesan_admin` TINYINT(1) NOT NULL DEFAULT 1,
    `notif_pengingat_bayar` TINYINT(1) NOT NULL DEFAULT 1,
    `bahasa` ENUM('id', 'en') NOT NULL DEFAULT 'id',
    `zona_waktu` ENUM('Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura') NOT NULL DEFAULT 'Asia/Jakarta',
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_pengaturan_pengguna_user` (`user_id`),
    CONSTRAINT `fk_pengaturan_pengguna_user`
        FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Informasi service center (satu baris, id = 1)
CREATE TABLE IF NOT EXISTS `service_center` (
    `id` TINYINT UNSIGNED NOT NULL,
    `nama` VARCHAR(150) NOT NULL,
    `telepon` VARCHAR(20) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `alamat` VARCHAR(255) NOT NULL,
    `jam_operasional` VARCHAR(100) NOT NULL,
    `logo` LONGTEXT DEFAULT NULL,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. Konfigurasi chatbot (satu baris, id = 1)
CREATE TABLE IF NOT EXISTS `chatbot_config` (
    `id` TINYINT UNSIGNED NOT NULL,
    `nama` VARCHAR(150) NOT NULL,
    `deskripsi` TEXT DEFAULT NULL,
    `instruksi` TEXT DEFAULT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- DATA AWAL DARI data_dummy.js DAN HALAMAN PRODUK/LAYANAN
-- Password akun awal disimpan sebagai hash bcrypt, bukan teks biasa.
-- Password yang dipakai tetap password dummy dari ZIP.
-- ============================================================================

INSERT INTO `users`
    (`id`, `kode_pengguna`, `nama`, `username`, `email`, `no_hp`, `password_hash`, `role`, `alamat`, `spesialisasi`, `status_teknisi`, `maks_tugas`)
VALUES
    (1, 'ADM001', 'Salsabila Putri Wandani', 'bila', 'wandanisalsabilaputri@gmail.com', '08182802940', '$2y$10$VROlGQLM6r483v7CMCOX/u.79fOXMLW3yKzFY9XP8hQoBihdm9Moy', 'admin', NULL, NULL, NULL, 10),
    (2, 'TEC001', 'Nur Aini', 'aini', 'ifynuraini@gmail.com', '087733313098', '$2y$10$QS.wU7vCuWLflYzj8jrwG.a/VTIUlkLGMQ1mLi7M8hbxD6RfzrzvC', 'teknisi', NULL, 'Laptop', 'Aktif', 10),
    (3, 'CUST001', 'Elisya Dwi Agustin', 'elisya', 'elisya359@gmail.com', '08816716281', '$2y$10$Kn8LrrA6TxOIiGuaLDcn3uSyp.F20Kp5INsrbzJXp3s4ztpUOgtqS', 'customer', 'Surakarta', NULL, NULL, 10)
ON DUPLICATE KEY UPDATE
    `kode_pengguna` = VALUES(`kode_pengguna`),
    `nama` = VALUES(`nama`),
    `username` = VALUES(`username`),
    `email` = VALUES(`email`),
    `no_hp` = VALUES(`no_hp`),
    `role` = VALUES(`role`),
    `alamat` = VALUES(`alamat`),
    `spesialisasi` = VALUES(`spesialisasi`),
    `status_teknisi` = VALUES(`status_teknisi`),
    `maks_tugas` = VALUES(`maks_tugas`);

INSERT INTO `pengaturan_pengguna` (`user_id`) VALUES (1), (2), (3)
ON DUPLICATE KEY UPDATE `user_id` = VALUES(`user_id`);

INSERT INTO `perangkat` (`id`, `customer_id`, `jenis`, `merek`, `model`) VALUES
    (1, 3, 'MacBook', 'Apple', 'MacBook Air M1'),
    (2, 3, 'Laptop', 'ASUS', 'VivoBook'),
    (3, 3, 'Laptop', 'Lenovo', 'ThinkPad')
ON DUPLICATE KEY UPDATE
    `customer_id` = VALUES(`customer_id`),
    `jenis` = VALUES(`jenis`),
    `merek` = VALUES(`merek`),
    `model` = VALUES(`model`);

INSERT INTO `tiket_servis`
    (`id`, `no_tiket`, `customer_id`, `perangkat_id`, `teknisi_id`, `keluhan`, `status`, `prioritas`,
     `diagnosis`, `tindakan_diarahkan`, `estimasi_biaya`, `status_persetujuan`, `tanggal_masuk`, `tanggal_selesai`)
VALUES
    (1, '1027', 3, 1, 2, 'Layar berkedip', 'Dalam Perbaikan', 'Sedang',
     'Kabel fleksibel LCD longgar dan konektor perlu penggantian.', NULL, 1250000.00, 'Disetujui', '2026-10-01 00:00:00', NULL),
    (2, '1028', 3, 2, 2, 'Beberapa tombol keyboard tidak berfungsi', 'Diagnosis', 'Sedang',
     'Jalur matrix keyboard mengalami korosi, disarankan ganti keyboard baru.', 'Ganti keyboard baru.', 450000.00, 'Menunggu', '2026-10-03 00:00:00', NULL),
    (3, '1026', 3, 3, 2, 'Baterai cepat habis dan overheat', 'Selesai', 'Sedang',
     'Pembersihan kipas, penggantian thermal paste, dan baterai baru selesai diuji.',
     'Pembersihan kipas, penggantian thermal paste, dan baterai baru selesai diuji.',
     650000.00, 'Disetujui', '2026-09-25 00:00:00', '2026-09-25 00:00:00')
ON DUPLICATE KEY UPDATE
    `no_tiket` = VALUES(`no_tiket`),
    `customer_id` = VALUES(`customer_id`),
    `perangkat_id` = VALUES(`perangkat_id`),
    `teknisi_id` = VALUES(`teknisi_id`),
    `keluhan` = VALUES(`keluhan`),
    `status` = VALUES(`status`),
    `diagnosis` = VALUES(`diagnosis`),
    `tindakan_diarahkan` = VALUES(`tindakan_diarahkan`),
    `estimasi_biaya` = VALUES(`estimasi_biaya`),
    `status_persetujuan` = VALUES(`status_persetujuan`),
    `tanggal_masuk` = VALUES(`tanggal_masuk`),
    `tanggal_selesai` = VALUES(`tanggal_selesai`);

INSERT INTO `suku_cadang` (`id`, `kode`, `nama`, `kategori`, `stok`, `harga`) VALUES
    (1, 'SC-001', 'Keyboard Laptop ASUS', 'Keyboard', 10, 300000.00),
    (2, 'SC-002', 'Layar LCD Lenovo ThinkPad', 'Layar', 12, 950000.00),
    (3, 'SC-003', 'Baterai MacBook Air M1', 'Baterai', 5, 850000.00),
    (4, 'SC-004', 'Engsel Layar Acer Aspire', 'Engsel', 8, 200000.00),
    (5, 'SC-005', 'RAM SODIMM 8GB DDR4', 'RAM', 15, 400000.00),
    (6, 'SC-006', 'SSD M.2 NVMe 512GB', 'Penyimpanan', 7, 750000.00)
ON DUPLICATE KEY UPDATE
    `kode` = VALUES(`kode`),
    `nama` = VALUES(`nama`),
    `kategori` = VALUES(`kategori`),
    `stok` = VALUES(`stok`),
    `harga` = VALUES(`harga`);

INSERT INTO `detail_tiket_suku_cadang`
    (`id`, `tiket_id`, `suku_cadang_id`, `nama_komponen`, `jumlah`, `harga_satuan`, `ketersediaan`, `status_penggunaan`)
VALUES
    (1, 1, NULL, 'Kabel Fleksibel LCD MacBook', 1, 350000.00, 'Menunggu Pengadaan', 'Dibutuhkan'),
    (2, 2, 1, 'Keyboard Laptop ASUS', 1, 300000.00, 'Tersedia', 'Dibutuhkan')
ON DUPLICATE KEY UPDATE
    `tiket_id` = VALUES(`tiket_id`),
    `suku_cadang_id` = VALUES(`suku_cadang_id`),
    `nama_komponen` = VALUES(`nama_komponen`),
    `jumlah` = VALUES(`jumlah`),
    `harga_satuan` = VALUES(`harga_satuan`),
    `ketersediaan` = VALUES(`ketersediaan`),
    `status_penggunaan` = VALUES(`status_penggunaan`);

INSERT INTO `pengadaan_suku_cadang`
    (`id`, `kode_pengajuan`, `tiket_id`, `detail_tiket_suku_cadang_id`, `suku_cadang_id`, `nama_komponen`,
     `teknisi_id`, `admin_persetuju_id`, `jumlah`, `harga_satuan`, `status`, `tanggal_pengajuan`, `tanggal_persetujuan`)
VALUES
    (1, 'REQ-001', 1, 1, NULL, 'Kabel Fleksibel LCD MacBook', 2, 1, 1, 350000.00, 'Disetujui', '2026-10-02', NULL),
    (2, 'REQ-002', 2, 2, 1, 'Keyboard Laptop ASUS', 2, NULL, 1, 300000.00, 'Menunggu Persetujuan', '2026-10-03', NULL)
ON DUPLICATE KEY UPDATE
    `kode_pengajuan` = VALUES(`kode_pengajuan`),
    `tiket_id` = VALUES(`tiket_id`),
    `detail_tiket_suku_cadang_id` = VALUES(`detail_tiket_suku_cadang_id`),
    `suku_cadang_id` = VALUES(`suku_cadang_id`),
    `nama_komponen` = VALUES(`nama_komponen`),
    `teknisi_id` = VALUES(`teknisi_id`),
    `admin_persetuju_id` = VALUES(`admin_persetuju_id`),
    `jumlah` = VALUES(`jumlah`),
    `harga_satuan` = VALUES(`harga_satuan`),
    `status` = VALUES(`status`),
    `tanggal_pengajuan` = VALUES(`tanggal_pengajuan`);

INSERT INTO `produk` (`id`, `nama`, `merek`, `kategori`, `deskripsi`, `harga`, `keterangan_harga`, `urutan_tampil`) VALUES
    (1, 'ASUS VivoBook', 'ASUS', 'Laptop', 'Laptop untuk kebutuhan kuliah, pekerjaan, dan penggunaan sehari-hari.', NULL, 'Hubungi untuk harga', 1),
    (2, 'Lenovo ThinkPad', 'Lenovo', 'Laptop', 'Laptop dengan desain profesional untuk produktivitas dan pekerjaan bisnis.', NULL, 'Hubungi untuk harga', 2),
    (3, 'Apple MacBook', 'Apple', 'Laptop', 'Laptop dengan desain premium untuk produktivitas dan kebutuhan kreatif.', NULL, 'Hubungi untuk harga', 3)
ON DUPLICATE KEY UPDATE
    `nama` = VALUES(`nama`),
    `merek` = VALUES(`merek`),
    `kategori` = VALUES(`kategori`),
    `deskripsi` = VALUES(`deskripsi`),
    `harga` = VALUES(`harga`),
    `keterangan_harga` = VALUES(`keterangan_harga`),
    `urutan_tampil` = VALUES(`urutan_tampil`);

INSERT INTO `layanan` (`id`, `nama`, `deskripsi`, `ikon`, `urutan_tampil`) VALUES
    (1, 'Perbaikan Laptop', 'Perbaikan berbagai kerusakan laptop, baik kerusakan hardware maupun software.', '🔧', 1),
    (2, 'Cleaning & Maintenance', 'Pembersihan bagian dalam laptop dan perawatan untuk menjaga performa perangkat.', '🧹', 2),
    (3, 'Upgrade Hardware', 'Peningkatan kapasitas RAM, SSD, dan komponen lainnya sesuai kebutuhan.', '💻', 3),
    (4, 'Install Ulang & Software', 'Instalasi sistem operasi, driver, dan software sesuai kebutuhan pelanggan.', '⚙️', 4),
    (5, 'Ganti Thermal Paste', 'Penggantian thermal paste untuk membantu menjaga suhu prosesor tetap optimal.', '🌡️', 5),
    (6, 'Diagnosis Laptop', 'Pemeriksaan perangkat untuk mengetahui penyebab kerusakan dan solusi perbaikan.', '🔍', 6)
ON DUPLICATE KEY UPDATE
    `nama` = VALUES(`nama`),
    `deskripsi` = VALUES(`deskripsi`),
    `ikon` = VALUES(`ikon`),
    `urutan_tampil` = VALUES(`urutan_tampil`);

INSERT INTO `chat_threads`
    (`id`, `customer_id`, `admin_id`, `nama_kontak`, `no_hp_kontak`, `email_kontak`, `channel`, `status`, `last_message_at`)
VALUES
    (1, 3, 1, 'Elisya Dwi Agustin', '08816716281', 'elisya359@gmail.com', 'WhatsApp', 'Terbuka', '2026-10-01 10:45:00')
ON DUPLICATE KEY UPDATE
    `customer_id` = VALUES(`customer_id`),
    `admin_id` = VALUES(`admin_id`),
    `nama_kontak` = VALUES(`nama_kontak`),
    `no_hp_kontak` = VALUES(`no_hp_kontak`),
    `email_kontak` = VALUES(`email_kontak`),
    `channel` = VALUES(`channel`),
    `status` = VALUES(`status`),
    `last_message_at` = VALUES(`last_message_at`);

INSERT INTO `chat_messages` (`id`, `thread_id`, `pengirim_id`, `peran_pengirim`, `isi`, `is_read`, `created_at`) VALUES
    (1, 1, 3, 'customer', 'Halo admin, bagaimana perkembangan servis MacBook saya (#1027)?', 1, '2026-10-01 10:30:00'),
    (2, 1, 1, 'admin', 'Halo Kak Elisya! Teknisi Nur Aini sudah mengecek unitnya, estimasi biaya Rp 1.250.000. Apakah berkenan dilanjutkan?', 1, '2026-10-01 10:38:00'),
    (3, 1, 3, 'customer', 'Baik kak, saya setuju untuk perbaikan MacBook #1027.', 0, '2026-10-01 10:45:00')
ON DUPLICATE KEY UPDATE
    `thread_id` = VALUES(`thread_id`),
    `pengirim_id` = VALUES(`pengirim_id`),
    `peran_pengirim` = VALUES(`peran_pengirim`),
    `isi` = VALUES(`isi`),
    `is_read` = VALUES(`is_read`),
    `created_at` = VALUES(`created_at`);

INSERT INTO `service_center` (`id`, `nama`, `telepon`, `email`, `alamat`, `jam_operasional`) VALUES
    (1, 'USH Service Center', '08182802940', 'wandanisalsabilaputri@gmail.com', 'Jl. Pendidikan No.1, Surakarta', 'Senin-Sabtu, 08.00-17.00')
ON DUPLICATE KEY UPDATE
    `nama` = VALUES(`nama`),
    `telepon` = VALUES(`telepon`),
    `email` = VALUES(`email`),
    `alamat` = VALUES(`alamat`),
    `jam_operasional` = VALUES(`jam_operasional`);

INSERT INTO `chatbot_config` (`id`, `nama`, `deskripsi`, `instruksi`, `is_active`) VALUES
    (1, 'ServiQo Assistant',
     'Asisten otomatis untuk membantu menjawab pertanyaan pelanggan.',
     'Halo! Saya asisten virtual ServiQo. Saya siap membantu pelanggan mengenai layanan servis, estimasi biaya, status perbaikan, dan informasi lainnya.',
     1)
ON DUPLICATE KEY UPDATE
    `nama` = VALUES(`nama`),
    `deskripsi` = VALUES(`deskripsi`),
    `instruksi` = VALUES(`instruksi`),
    `is_active` = VALUES(`is_active`);

-- Rekening bank sengaja belum diisi karena nomor rekening pada halaman
-- pembayaran masih placeholder. Isi tabel `rekening_bank` dengan nomor resmi
-- sebelum fitur pembayaran dipakai.

-- Pemeriksaan cepat setelah impor:
-- SELECT COUNT(*) AS jumlah_tabel FROM information_schema.TABLES
-- WHERE TABLE_SCHEMA = 'serviqo';
