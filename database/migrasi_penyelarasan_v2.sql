-- Migrasi penyelarasan ServiQo v2
-- Aman dijalankan lebih dari satu kali pada database serviqo yang sudah berisi data.
-- File ini tidak menghapus database, tabel, user, tiket, atau pembayaran.

CREATE DATABASE IF NOT EXISTS `serviqo`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE `serviqo`;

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

-- Tambah kolom dedupe_key hanya bila belum ada.
SET @serviqo_has_dedupe := (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'notifikasi'
      AND COLUMN_NAME = 'dedupe_key'
);
SET @serviqo_sql := IF(
    @serviqo_has_dedupe = 0,
    'ALTER TABLE `notifikasi` ADD COLUMN `dedupe_key` VARCHAR(191) DEFAULT NULL AFTER `url`',
    'SELECT ''Kolom notifikasi.dedupe_key sudah ada'' AS info'
);
PREPARE serviqo_stmt FROM @serviqo_sql;
EXECUTE serviqo_stmt;
DEALLOCATE PREPARE serviqo_stmt;

-- Tambah indeks unik dedupe hanya bila belum ada.
SET @serviqo_has_dedupe_index := (
    SELECT COUNT(*)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'notifikasi'
      AND INDEX_NAME = 'uq_notifikasi_dedupe'
);
SET @serviqo_sql := IF(
    @serviqo_has_dedupe_index = 0,
    'ALTER TABLE `notifikasi` ADD UNIQUE KEY `uq_notifikasi_dedupe` (`dedupe_key`)',
    'SELECT ''Indeks uq_notifikasi_dedupe sudah ada'' AS info'
);
PREPARE serviqo_stmt FROM @serviqo_sql;
EXECUTE serviqo_stmt;
DEALLOCATE PREPARE serviqo_stmt;

-- Tambah foto kerusakan tiket hanya bila belum ada.
SET @serviqo_has_foto_kerusakan := (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tiket_servis'
      AND COLUMN_NAME = 'foto_kerusakan'
);
SET @serviqo_sql := IF(
    @serviqo_has_foto_kerusakan = 0,
    'ALTER TABLE `tiket_servis` ADD COLUMN `foto_kerusakan` VARCHAR(255) DEFAULT NULL',
    'SELECT ''Kolom tiket_servis.foto_kerusakan sudah ada'' AS info'
);
PREPARE serviqo_stmt FROM @serviqo_sql;
EXECUTE serviqo_stmt;
DEALLOCATE PREPARE serviqo_stmt;

-- Setiap user lama mendapat baris pengaturan bila belum punya.
INSERT IGNORE INTO `pengaturan_pengguna` (`user_id`)
SELECT `id` FROM `users`;

SELECT 'Migrasi penyelarasan ServiQo v2 selesai. Database lama tidak dihapus.' AS info;
