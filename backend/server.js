const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function loadEnvFile() {
  // Loader .env sederhana agar backend/.env benar-benar terbaca tanpa
  // menambah dependency. Variabel dari terminal tetap diprioritaskan.
  try {
    const envPath = path.join(__dirname, '.env');
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq < 1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch (_) {
    // .env bersifat opsional; konfigurasi bawaan Laragon tetap dipakai.
  }
}
loadEnvFile();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, '..');
const UPLOADS = path.join(ROOT, 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'serviqo',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4'
});

app.use(cors());
app.use(express.json({ limit: '12mb' }));

const SECRET = process.env.JWT_SECRET || 'serviqo-lokal-ganti-di-env';
const GOOGLE_CLIENT_ID = String(process.env.GOOGLE_CLIENT_ID || '').trim();
// URL JWKS hanya boleh diganti saat pengujian otomatis. Di pemakaian biasa
// backend selalu mengambil kunci publik resmi Google.
const GOOGLE_JWKS_URL = process.env.NODE_ENV === 'test' && process.env.GOOGLE_JWKS_URL
  ? process.env.GOOGLE_JWKS_URL
  : 'https://www.googleapis.com/oauth2/v3/certs';
const STATUSES = ['Tiket Baru','Menunggu Konfirmasi','Diagnosis','Menunggu Persetujuan','Menunggu Suku Cadang','Dalam Perbaikan','Quality Control','Siap','Selesai','Dibatalkan'];

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}
function signToken(user) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({
    sub: user.id, role: user.role, email: user.email,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7
  }));
  const sig = crypto.createHmac('sha256', SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}
function verifyToken(token) {
  try {
    const [header, payload, sig] = String(token || '').split('.');
    if (!header || !payload || !sig) return null;
    const expected = crypto.createHmac('sha256', SECRET).update(`${header}.${payload}`).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch (_) { return null; }
}
async function authUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const data = verifyToken(token);
  if (!data) return null;
  const [rows] = await pool.query('SELECT * FROM users WHERE id = ? AND is_active = 1 LIMIT 1', [data.sub]);
  return rows[0] || null;
}
async function requireAuth(req, res, next) {
  try {
    req.user = await authUser(req);
    if (!req.user) return res.status(401).json({ ok: false, message: 'Silakan login terlebih dahulu.' });
    next();
  } catch (err) { next(err); }
}
function publicUser(u, extra = {}) {
  return {
    id: u.kode_pengguna, dbId: u.id, nama: u.nama, username: u.username,
    email: u.email, displayEmail: u.email, accountEmail: String(u.email).toLowerCase(),
    hp: u.no_hp, telepon: u.no_hp, role: u.role, alamat: u.alamat || '',
    foto: u.foto || '', spesialisasi: u.spesialisasi || '',
    status: u.status_teknisi || 'Aktif', maksTugas: u.maks_tugas,
    tugasAktif: Number(extra.tugasAktif || 0), selesai: Number(extra.selesai || 0), lastLoginAt: u.last_login_at ? new Date(u.last_login_at).toISOString() : ''
  };
}
function moneyText(value) {
  if (value === null || value === undefined || value === '') return 'Belum ada estimasi';
  return 'Rp ' + Number(value).toLocaleString('id-ID');
}
function parseMoney(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return value;
  const digits = String(value).replace(/[^\d]/g, '');
  return digits ? Number(digits) : null;
}
function dateText(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
const MONTHS = { jan:0, feb:1, mar:2, apr:3, mei:4, jun:5, jul:6, agu:7, sep:8, sept:8, okt:9, nov:10, des:11 };
function parseDate(value) {
  if (!value) return null;
  const s = String(value).trim();
  const iso = new Date(s);
  if (/^\d{4}-\d{2}-\d{2}/.test(s) && !Number.isNaN(iso.getTime())) return iso;
  const m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (m && MONTHS[m[2].toLowerCase()] !== undefined) {
    return new Date(Number(m[3]), MONTHS[m[2].toLowerCase()], Number(m[1]));
  }
  return Number.isNaN(iso.getTime()) ? null : iso;
}
function mysqlDate(value) {
  const d = value instanceof Date ? value : parseDate(value);
  if (!d || Number.isNaN(d.getTime())) return null;
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
function normalizeStatus(value, fallback = 'Tiket Baru') {
  const key = String(value || '').trim().toLowerCase();
  const found = STATUSES.find(s => s.toLowerCase() === key);
  if (found) return found;
  if (key === 'qc') return 'Quality Control';
  if (key === 'menunggu persetujuan customer') return 'Menunggu Persetujuan';
  return fallback;
}
function normalizePriority(value) {
  const key = String(value || '').trim().toLowerCase();
  if (key === 'tinggi') return 'Tinggi';
  if (key === 'rendah') return 'Rendah';
  return 'Sedang';
}
function clean(value, max = 255) {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  return s ? s.slice(0, max) : null;
}
async function findUser(identifier, role) {
  const key = String(identifier || '').trim().toLowerCase();
  if (!key) return null;
  const [rows] = await pool.query(
    `SELECT * FROM users
     WHERE (LOWER(email) = ? OR LOWER(username) = ? OR LOWER(kode_pengguna) = ? OR LOWER(nama) = ?)
       ${role ? 'AND role = ?' : ''}
     LIMIT 1`,
    role ? [key, key, key, key, role] : [key, key, key, key]
  );
  return rows[0] || null;
}


function googleAuthError(message, statusCode = 401) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

let googleJwksCache = { expiresAt: 0, keys: [] };
async function fetchGoogleJwks(forceRefresh = false) {
  if (!forceRefresh && googleJwksCache.keys.length && googleJwksCache.expiresAt > Date.now()) {
    return googleJwksCache.keys;
  }
  let response;
  try {
    response = await fetch(GOOGLE_JWKS_URL, { headers: { Accept: 'application/json' } });
  } catch (_) {
    throw googleAuthError('Backend tidak dapat menghubungi Google untuk memeriksa login. Periksa koneksi internet lalu coba lagi.', 502);
  }
  if (!response.ok) {
    throw googleAuthError('Backend tidak dapat memeriksa login Google saat ini. Coba lagi sebentar lagi.', 502);
  }
  const data = await response.json().catch(() => null);
  const keys = Array.isArray(data?.keys) ? data.keys : [];
  if (!keys.length) throw googleAuthError('Kunci verifikasi Google tidak tersedia. Coba lagi sebentar lagi.', 502);
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAge = Number((cacheControl.match(/max-age=(\d+)/) || [])[1] || 3600);
  googleJwksCache = { keys, expiresAt: Date.now() + Math.max(60, maxAge) * 1000 };
  return keys;
}

async function verifyGoogleIdToken(credential) {
  if (!GOOGLE_CLIENT_ID) {
    throw googleAuthError('Login Google belum aktif karena GOOGLE_CLIENT_ID belum dipasang di backend/.env.', 503);
  }
  const parts = String(credential || '').split('.');
  if (parts.length !== 3) throw googleAuthError('Token Google tidak valid. Silakan coba login Google lagi.');
  let header;
  let claims;
  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch (_) {
    throw googleAuthError('Token Google tidak valid. Silakan coba login Google lagi.');
  }
  if (header.alg !== 'RS256' || !header.kid) {
    throw googleAuthError('Token Google tidak valid. Silakan coba login Google lagi.');
  }

  let keys = await fetchGoogleJwks(false);
  let jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk) {
    keys = await fetchGoogleJwks(true);
    jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  }
  if (!jwk) throw googleAuthError('Token Google tidak dapat diverifikasi. Silakan coba lagi.');

  let signatureValid = false;
  try {
    const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    signatureValid = crypto.verify(
      'RSA-SHA256',
      Buffer.from(`${parts[0]}.${parts[1]}`),
      publicKey,
      Buffer.from(parts[2], 'base64url')
    );
  } catch (_) {
    signatureValid = false;
  }
  if (!signatureValid) throw googleAuthError('Token Google tidak valid. Silakan coba login Google lagi.');

  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  const now = Math.floor(Date.now() / 1000);
  const email = clean(claims.email, 150)?.toLowerCase();
  const emailVerified = claims.email_verified === true || claims.email_verified === 'true';
  if (!audiences.includes(GOOGLE_CLIENT_ID)) {
    throw googleAuthError('Token Google bukan untuk aplikasi ServiQo ini.');
  }
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss)) {
    throw googleAuthError('Token Google tidak berasal dari Google.');
  }
  if (!claims.exp || Number(claims.exp) <= now) {
    throw googleAuthError('Sesi login Google sudah kedaluwarsa. Silakan coba lagi.');
  }
  if (claims.iat && Number(claims.iat) > now + 300) {
    throw googleAuthError('Token Google tidak valid. Silakan coba login Google lagi.');
  }
  if (!claims.sub || !email || !emailVerified) {
    throw googleAuthError('Akun Google harus mempunyai email terverifikasi untuk login ke ServiQo.');
  }
  return {
    googleId: String(claims.sub).slice(0, 255),
    email,
    nama: clean(claims.name, 150) || email.split('@')[0],
    foto: safeGooglePicture(claims.picture)
  };
}

function safeGooglePicture(value) {
  const picture = clean(value, 2048);
  if (!picture) return null;
  try {
    const url = new URL(picture);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || !(host === 'googleusercontent.com' || host.endsWith('.googleusercontent.com'))) return null;
    return picture;
  } catch (_) {
    return null;
  }
}

async function uniqueGoogleUsername(conn, email) {
  const base = (email.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'customer')
    .replace(/^[._-]+|[._-]+$/g, '') || 'customer';
  for (let attempt = 0; attempt < 50; attempt++) {
    const suffix = attempt === 0 ? '' : String(attempt + 1);
    const candidate = `${base.slice(0, 50 - suffix.length)}${suffix}`;
    const [rows] = await conn.query('SELECT id FROM users WHERE LOWER(username) = ? LIMIT 1', [candidate]);
    if (!rows.length) return candidate;
  }
  return `customer${Date.now().toString().slice(-10)}`.slice(0, 50);
}

async function uniqueCustomerCode(conn) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = `CUST${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`.slice(0, 20);
    const [rows] = await conn.query('SELECT id FROM users WHERE kode_pengguna = ? LIMIT 1', [candidate]);
    if (!rows.length) return candidate;
  }
  throw googleAuthError('Kode customer baru tidak dapat dibuat. Coba lagi sebentar lagi.', 500);
}

async function findOrCreateGoogleCustomer(profile) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      let [rows] = await conn.query('SELECT * FROM users WHERE google_id = ? LIMIT 1 FOR UPDATE', [profile.googleId]);
      let user = rows[0] || null;
      let linkedExisting = false;

      if (!user) {
        [rows] = await conn.query('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1 FOR UPDATE', [profile.email]);
        user = rows[0] || null;
        linkedExisting = Boolean(user);
      }

      if (user) {
        if (user.role !== 'customer') {
          throw googleAuthError('Email Google ini terdaftar sebagai admin/teknisi. Login Google hanya untuk customer.', 403);
        }
        if (!user.is_active) throw googleAuthError('Akun customer ini tidak aktif. Hubungi Admin.', 403);
        if (user.google_id && user.google_id !== profile.googleId) {
          throw googleAuthError('Email ini sudah terhubung ke akun Google lain.', 409);
        }
        await conn.query(
          `UPDATE users
           SET google_id = ?, foto = COALESCE(NULLIF(foto, ''), ?), last_login_at = NOW()
           WHERE id = ?`,
          [profile.googleId, profile.foto, user.id]
        );
        await conn.query('INSERT IGNORE INTO pengaturan_pengguna (user_id) VALUES (?)', [user.id]);
        [rows] = await conn.query('SELECT * FROM users WHERE id = ? LIMIT 1', [user.id]);
        await conn.commit();
        return { user: rows[0], created: false, linkedExisting };
      }

      const username = await uniqueGoogleUsername(conn, profile.email);
      const kode = await uniqueCustomerCode(conn);
      const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(48).toString('base64url'), 10);
      const [result] = await conn.query(
        `INSERT INTO users
           (kode_pengguna,nama,username,email,no_hp,password_hash,role,alamat,foto,google_id,spesialisasi,status_teknisi,maks_tugas,last_login_at)
         VALUES (?,?,?,?,'',?,'customer',NULL,?,?,NULL,NULL,10,NOW())`,
        [kode, profile.nama, username, profile.email, randomPasswordHash, profile.foto, profile.googleId]
      );
      await conn.query('INSERT IGNORE INTO pengaturan_pengguna (user_id) VALUES (?)', [result.insertId]);
      [rows] = await conn.query('SELECT * FROM users WHERE id = ? LIMIT 1', [result.insertId]);
      await conn.commit();
      return { user: rows[0], created: true, linkedExisting: false };
    } catch (err) {
      await conn.rollback().catch(() => {});
      if (err.code === 'ER_DUP_ENTRY' && attempt < 2) continue;
      throw err;
    } finally {
      conn.release();
    }
  }
  throw googleAuthError('Login Google gagal karena data akun berubah bersamaan. Coba lagi.', 409);
}


async function ensureCompatibilitySchema() {
  const [[col]] = await pool.query(
    `SELECT COUNT(*) AS jumlah FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifikasi' AND COLUMN_NAME = 'dedupe_key'`
  );
  if (!Number(col.jumlah)) {
    await pool.query('ALTER TABLE notifikasi ADD COLUMN dedupe_key VARCHAR(191) DEFAULT NULL');
  }
  const [[idx]] = await pool.query(
    `SELECT COUNT(*) AS jumlah FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifikasi' AND INDEX_NAME = 'uq_notifikasi_dedupe'`
  );
  if (!Number(idx.jumlah)) {
    await pool.query('ALTER TABLE notifikasi ADD UNIQUE KEY uq_notifikasi_dedupe (dedupe_key)');
  }
  const [[fotoCol]] = await pool.query(
    `SELECT COUNT(*) AS jumlah FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tiket_servis' AND COLUMN_NAME = 'foto_kerusakan'`
  );
  if (!Number(fotoCol.jumlah)) {
    await pool.query('ALTER TABLE tiket_servis ADD COLUMN foto_kerusakan VARCHAR(255) DEFAULT NULL');
  }
  await pool.query('INSERT IGNORE INTO pengaturan_pengguna (user_id) SELECT id FROM users');
}

async function notificationAllowed(userId, tipe) {
  const [[settings]] = await pool.query('SELECT * FROM pengaturan_pengguna WHERE user_id=?', [userId]);
  if (!settings) return true;
  if (tipe === 'Tiket Baru') return !!settings.notif_tiket_baru;
  if (tipe === 'Update Status') return !!settings.notif_update_status;
  if (tipe === 'Pesan Admin') return !!settings.notif_pesan_admin;
  if (tipe === 'Pengingat Pembayaran') return !!settings.notif_pengingat_bayar;
  return true;
}

async function createNotifications(userIds, { tiketId = null, tipe = 'Lainnya', judul, pesan, url = null, dedupeKey = null }) {
  const ids = [...new Set((Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean).map(Number))];
  for (const userId of ids) {
    if (!(await notificationAllowed(userId, tipe))) continue;
    await pool.query(
      `INSERT IGNORE INTO notifikasi (user_id,tiket_id,tipe,judul,pesan,url,dedupe_key)
       VALUES (?,?,?,?,?,?,?)`,
      [userId, tiketId, tipe, clean(judul,150) || 'Notifikasi ServiQo', clean(pesan,5000) || '-', clean(url,255),
       dedupeKey ? `${dedupeKey}:user:${userId}`.slice(0,191) : null]
    );
  }
}

async function adminIds() {
  const [rows] = await pool.query("SELECT id FROM users WHERE role='admin' AND is_active=1");
  return rows.map(r => r.id);
}

function isoDate(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

app.get('/api/health', async (req, res, next) => {
  try {
    const [[db]] = await pool.query('SELECT DATABASE() AS nama');
    const [[tables]] = await pool.query(
      'SELECT COUNT(*) AS jumlah FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()'
    );
    res.json({ ok: true, database: db.nama, jumlahTabel: Number(tables.jumlah) });
  } catch (err) { next(err); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { identifier, username, email, password, role } = req.body || {};
    const user = await findUser(identifier || username || email, role);
    if (!user || !(await bcrypt.compare(String(password || ''), user.password_hash))) {
      return res.status(401).json({ ok: false, message: 'Username/Email atau Password salah, atau akun tidak sesuai role ini!' });
    }
    if (user.role === 'teknisi' && user.status_teknisi === 'Tidak Aktif') {
      return res.status(403).json({ ok: false, message: `Akun teknisi ${user.nama} berstatus Tidak Aktif. Hubungi Admin.` });
    }
    await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
    const session = { ...publicUser(user), token: signToken(user) };
    res.json({ ok: true, user: session, token: session.token });
  } catch (err) { next(err); }
});

app.get('/api/auth/google/config', (req, res) => {
  res.json({
    ok: true,
    configured: Boolean(GOOGLE_CLIENT_ID),
    clientId: GOOGLE_CLIENT_ID || ''
  });
});

app.post('/api/auth/google', async (req, res, next) => {
  try {
    const profile = await verifyGoogleIdToken(req.body?.credential);
    const { user, created, linkedExisting } = await findOrCreateGoogleCustomer(profile);
    const session = { ...publicUser(user), token: signToken(user) };
    res.json({
      ok: true,
      user: session,
      token: session.token,
      created,
      linkedExisting,
      message: created
        ? 'Akun customer ServiQo berhasil dibuat dengan Google.'
        : 'Login Google berhasil.'
    });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ ok: false, message: err.message });
    next(err);
  }
});


app.post('/api/auth/register', async (req, res, next) => {
  try {
    const body = req.body || {};
    const nama = clean(body.nama, 150);
    const username = clean(body.username, 50)?.toLowerCase();
    const email = clean(body.email, 150)?.toLowerCase();
    const hp = clean(body.hp || body.telepon, 20);
    const password = String(body.password || '');
    const role = ['admin','customer','teknisi'].includes(body.role) ? body.role : 'customer';
    if (!nama || !username || !email || !hp || password.length < 4) {
      return res.status(400).json({ ok: false, message: 'Semua kolom wajib diisi dan password minimal 4 karakter.' });
    }
    const [dup] = await pool.query('SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? LIMIT 1', [email, username]);
    if (dup.length) return res.status(409).json({ ok: false, message: 'Username atau Email sudah terdaftar. Silakan gunakan yang lain atau langsung Login.' });
    const prefix = role === 'admin' ? 'ADM' : role === 'teknisi' ? 'TEC' : 'CUST';
    const kode = `${prefix}${Date.now().toString().slice(-6)}`;
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users (kode_pengguna,nama,username,email,no_hp,password_hash,role,alamat,spesialisasi,status_teknisi,maks_tugas)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [kode, nama, username, email, hp, hash, role, clean(body.alamat), role === 'teknisi' ? (clean(body.spesialisasi,100) || 'Laptop') : null,
       role === 'teknisi' ? 'Aktif' : null, Number(body.maksTugas || 10)]
    );
    await pool.query('INSERT IGNORE INTO pengaturan_pengguna (user_id) VALUES (?)', [result.insertId]);
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
    res.status(201).json({ ok: true, user: publicUser(rows[0]), message: 'Registrasi berhasil! Data akun telah tersimpan ke database.' });
  } catch (err) { next(err); }
});

app.post('/api/auth/request-password-reset', async (req, res, next) => {
  try {
    const { identifier, email, username, role } = req.body || {};
    const user = await findUser(identifier || email || username, role);
    if (!user) return res.status(404).json({ ok: false, message: 'Username atau Email tidak ditemukan di database untuk role ini.' });
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await pool.query('UPDATE password_reset_tokens SET used_at=NOW() WHERE user_id=? AND used_at IS NULL', [user.id]);
    await pool.query(
      'INSERT INTO password_reset_tokens (user_id,token_hash,expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL 30 MINUTE))',
      [user.id, tokenHash]
    );
    // Alur lokal: belum ada pengiriman email, jadi token dikembalikan ke halaman
    // yang meminta. Ini belum membuktikan kepemilikan email.
    res.json({
      ok: true,
      resetToken: token,
      expiresInMinutes: 30,
      message: 'Token reset lokal dibuat dan berlaku 30 menit. Email reset belum dikirim karena layanan email belum dipasang.'
    });
  } catch (err) { next(err); }
});

app.post('/api/auth/reset-password', async (req, res, next) => {
  try {
    const { identifier, email, username, role, resetToken, token, newPassword, password } = req.body || {};
    const user = await findUser(identifier || email || username, role);
    const nextPassword = String(newPassword || password || '');
    const suppliedToken = String(resetToken || token || '');
    if (!user) return res.status(404).json({ ok: false, message: 'Username atau Email tidak ditemukan di database untuk role ini.' });
    if (!suppliedToken) return res.status(400).json({ ok: false, message: 'Token reset wajib diisi. Minta token reset terlebih dahulu.' });
    if (nextPassword.length < 4) return res.status(400).json({ ok: false, message: 'Password baru minimal 4 karakter.' });
    const tokenHash = crypto.createHash('sha256').update(suppliedToken).digest('hex');
    const [[row]] = await pool.query(
      `SELECT id FROM password_reset_tokens
       WHERE user_id=? AND token_hash=? AND used_at IS NULL AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [user.id, tokenHash]
    );
    if (!row) return res.status(400).json({ ok: false, message: 'Token reset tidak valid, sudah dipakai, atau sudah kedaluwarsa.' });
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(nextPassword, 10), user.id]);
    await pool.query('UPDATE password_reset_tokens SET used_at=NOW() WHERE user_id=? AND used_at IS NULL', [user.id]);
    res.json({ ok: true, message: 'Password berhasil diperbarui. Silakan login menggunakan password baru.' });
  } catch (err) { next(err); }
});

app.post('/api/auth/change-password', requireAuth, async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body || {};
    if (!(await bcrypt.compare(String(oldPassword || ''), req.user.password_hash))) {
      return res.status(401).json({ ok: false, message: 'Password lama salah.' });
    }
    if (String(newPassword || '').length < 4) return res.status(400).json({ ok: false, message: 'Password baru minimal 4 karakter.' });
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(String(newPassword), 10), req.user.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

function deviceText(row) {
  const parts = [row.jenis, row.merek, row.model].filter(Boolean);
  if (row.jenis === 'MacBook') return row.model || parts.join(' ');
  return parts.join(' ').trim();
}

app.get('/api/bootstrap', async (req, res, next) => {
  try {
    const me = await authUser(req);
    const [produkRows] = await pool.query('SELECT * FROM produk WHERE is_active = 1 ORDER BY urutan_tampil, id');
    const [layananRows] = await pool.query('SELECT * FROM layanan WHERE is_active = 1 ORDER BY urutan_tampil, id');
    const [rekeningRows] = await pool.query('SELECT * FROM rekening_bank WHERE is_active = 1 ORDER BY bank');
    const [[serviceCenter]] = await pool.query('SELECT * FROM service_center WHERE id = 1');
    const [[chatbot]] = await pool.query('SELECT * FROM chatbot_config WHERE id = 1');

    const data = {
      ok: true, authenticated: !!me, role: me?.role || null,
      users: [], tiket: [], sukuCadang: [], stokSukuCadang: [], chats: [],
      produk: produkRows.map(p => ({ id:p.id, nama:p.nama, merek:p.merek, kategori:p.kategori, deskripsi:p.deskripsi, harga:p.harga, keteranganHarga:p.keterangan_harga, gambar:p.gambar })),
      layanan: layananRows.map(l => ({ id:l.id, nama:l.nama, deskripsi:l.deskripsi, ikon:l.ikon })),
      rekeningBank: rekeningRows.map(r => ({ id:r.id, bank:r.bank, nomorRekening:r.nomor_rekening, atasNama:r.atas_nama })),
      serviceCenterInfo: serviceCenter ? {
        nama: serviceCenter.nama, telepon: serviceCenter.telepon, email: serviceCenter.email,
        alamat: serviceCenter.alamat, jamOperasional: serviceCenter.jam_operasional, logo: serviceCenter.logo || ''
      } : {},
      chatbotConfig: chatbot ? { nama: chatbot.nama, deskripsi: chatbot.deskripsi, instruksi: chatbot.instruksi, aktif: !!chatbot.is_active, isActive: !!chatbot.is_active } : {},
      pembayaranCustomer: [], notifSettings: null, notifikasi: [], chatbotSimMessages: []
    };
    if (!me) return res.json(data);

    const [userRows] = await pool.query(`
      SELECT u.*,
        SUM(CASE WHEN t.id IS NOT NULL AND t.status NOT IN ('Selesai','Dibatalkan') THEN 1 ELSE 0 END) AS tugas_aktif,
        SUM(CASE WHEN t.status = 'Selesai' THEN 1 ELSE 0 END) AS selesai
      FROM users u LEFT JOIN tiket_servis t ON t.teknisi_id = u.id
      GROUP BY u.id ORDER BY u.id`);
    data.users = userRows.map(u => publicUser(u, { tugasAktif: u.tugas_aktif, selesai: u.selesai }));

    const [ticketRows] = await pool.query(`
      SELECT t.*, c.kode_pengguna AS customer_kode, c.nama AS customer_nama, c.username AS customer_username,
             c.email AS customer_email, c.no_hp AS customer_hp,
             tek.kode_pengguna AS teknisi_kode, tek.nama AS teknisi_nama, tek.username AS teknisi_username, tek.email AS teknisi_email,
             p.jenis, p.merek, p.model, p.imei_serial, p.warna, p.foto AS foto_perangkat,
             q.hasil AS qc_hasil, q.catatan AS qc_catatan,
             q.layar_display, q.keyboard_trackpad, q.baterai_pengisian, q.port_usb_typec,
             q.speaker_audio, q.webcam_mikrofon, q.wifi_bluetooth, q.suhu_kipas,
             pay.status AS pembayaran_status, pay.bank_tujuan, pay.bukti_file, pay.tanggal_bayar, pay.jumlah AS pembayaran_jumlah,
             COALESCE(parts.biaya_suku_cadang,0) AS biaya_suku_cadang, resp.first_response_at
      FROM tiket_servis t
      JOIN users c ON c.id = t.customer_id
      JOIN perangkat p ON p.id = t.perangkat_id
      LEFT JOIN users tek ON tek.id = t.teknisi_id
      LEFT JOIN quality_control q ON q.tiket_id = t.id
      LEFT JOIN pembayaran_servis pay ON pay.id = (
        SELECT p2.id FROM pembayaran_servis p2 WHERE p2.tiket_id = t.id ORDER BY p2.id DESC LIMIT 1
      )
      LEFT JOIN (
        SELECT tiket_id, SUM(jumlah * harga_satuan) AS biaya_suku_cadang
        FROM detail_tiket_suku_cadang
        WHERE status_penggunaan <> 'Dibatalkan'
        GROUP BY tiket_id
      ) parts ON parts.tiket_id = t.id
      LEFT JOIN (
        SELECT tiket_id, MIN(created_at) AS first_response_at
        FROM riwayat_status_tiket
        WHERE status_sebelum IS NOT NULL
        GROUP BY tiket_id
      ) resp ON resp.tiket_id = t.id
      ORDER BY t.tanggal_masuk DESC, t.id DESC`);
    const [historyRows] = await pool.query(
      'SELECT tiket_id,status_sesudah,catatan,created_at FROM riwayat_status_tiket ORDER BY created_at ASC,id ASC'
    );
    const historyByTicket = {};
    for (const h of historyRows) {
      (historyByTicket[h.tiket_id] ||= []).push({
        status: h.status_sesudah,
        catatan: h.catatan || '',
        createdAt: isoDate(h.created_at),
        tanggal: dateText(h.created_at)
      });
    }
    data.tiket = ticketRows.map(t => {
      const qcValues = [t.layar_display,t.keyboard_trackpad,t.baterai_pengisian,t.port_usb_typec,t.speaker_audio,t.webcam_mikrofon,t.wifi_bluetooth,t.suhu_kipas];
      const qcChecklist = {};
      qcValues.forEach((v, i) => { if (v !== null && v !== undefined) qcChecklist[`check${i + 1}`] = v ? 'Berfungsi' : 'Tidak Berfungsi'; });
      return {
        id: `#${t.no_tiket}`, dbId: t.id,
        customerId: t.customer_kode, customerNama: t.customer_nama, pelanggan: t.customer_nama, customer: t.customer_nama,
        customerUsername: t.customer_username, customerEmail: t.customer_email, customerTelepon: t.customer_hp, telepon: t.customer_hp,
        perangkatId: t.perangkat_id, perangkat: deviceText(t), jenisPerangkat: t.jenis, merek: t.merek, merk: t.merek,
        model: t.model, serialNumber: t.imei_serial || '', imeiSerial: t.imei_serial || '', warna: t.warna || '', fotoPerangkat: t.foto_perangkat || '',
        keluhan: t.keluhan, status: t.status, prioritas: t.prioritas,
        teknisiId: t.teknisi_kode || '', teknisiNama: t.teknisi_nama || '', teknisi: t.teknisi_nama || '',
        teknisiUsername: t.teknisi_username || '', teknisiEmail: t.teknisi_email || '',
        tanggal: dateText(t.tanggal_masuk), tanggalMasuk: dateText(t.tanggal_masuk), tanggalMasukISO: isoDate(t.tanggal_masuk), tanggalISO: isoDate(t.tanggal_masuk),
        tglSelesai: dateText(t.tanggal_selesai), tglSelesaiSingkat: dateText(t.tanggal_selesai), tanggalSelesaiISO: isoDate(t.tanggal_selesai),
        estimasiBiaya: moneyText(t.estimasi_biaya), biaya: moneyText(t.estimasi_biaya), estimasiBiayaAngka: t.estimasi_biaya === null ? null : Number(t.estimasi_biaya), biayaAngka: t.estimasi_biaya === null ? null : Number(t.estimasi_biaya), biayaSukuCadangAngka: Number(t.biaya_suku_cadang || 0), biayaJasaAngka: t.estimasi_biaya === null ? null : Math.max(Number(t.estimasi_biaya) - Number(t.biaya_suku_cadang || 0), 0),
        estimasiWaktu: t.estimasi_waktu || '', catatanDiagnosis: t.diagnosis || '', hasilDiagnosis: t.diagnosis || '', diagnosis: t.diagnosis || '',
        penyebabKerusakan: t.penyebab_kerusakan || '', tindakan: t.tindakan_diarahkan || '', tindakanPerbaikan: t.tindakan_diarahkan || '',
        catatanTeknisi: t.catatan_teknisi || '', fotoKerusakan: t.foto_kerusakan || '', statusPersetujuan: t.status_persetujuan, persetujuanAt: isoDate(t.persetujuan_at),
        alasanPenolakan: t.alasan_penolakan || '', sumber: t.sumber,
        qcChecklist, hasilQc: t.qc_hasil || '', catatanQc: t.qc_catatan || '',
        statusPembayaran: t.pembayaran_status === 'Terverifikasi' ? 'Lunas' : (t.pembayaran_status || ''),
        metodePembayaran: t.bank_tujuan || '', buktiPembayaran: t.bukti_file || '',
        tanggalPembayaran: dateText(t.tanggal_bayar), tanggalPembayaranISO: isoDate(t.tanggal_bayar), firstResponseAt: isoDate(t.first_response_at), pembayaranJumlah: t.pembayaran_jumlah === null || t.pembayaran_jumlah === undefined ? null : Number(t.pembayaran_jumlah), riwayatStatus: historyByTicket[t.id] || []
      };
    });

    const [requestRows] = await pool.query(`
      SELECT r.*, t.no_tiket, p.jenis, p.merek, p.model, tek.nama AS teknisi_nama, tek.email AS teknisi_email
      FROM pengadaan_suku_cadang r
      JOIN tiket_servis t ON t.id = r.tiket_id
      JOIN perangkat p ON p.id = t.perangkat_id
      JOIN users tek ON tek.id = r.teknisi_id
      ORDER BY r.tanggal_pengajuan DESC, r.id DESC`);
    data.sukuCadang = requestRows.map(r => ({
      id: r.kode_pengajuan, dbId: r.id, idTiket: `#${r.no_tiket}`, tiketId: `#${r.no_tiket}`,
      perangkat: deviceText(r), teknisi: r.teknisi_nama, teknisiNama: r.teknisi_nama, teknisiEmail: r.teknisi_email,
      komponen: r.nama_komponen, namaKomponen: r.nama_komponen, jumlah: r.jumlah,
      harga: moneyText(r.harga_satuan), hargaAngka: r.harga_satuan, status: r.status,
      tanggal: dateText(r.tanggal_pengajuan), tanggalISO: isoDate(r.tanggal_pengajuan)
    }));

    const [stockRows] = await pool.query('SELECT * FROM suku_cadang WHERE is_active = 1 ORDER BY kode');
    data.stokSukuCadang = stockRows.map(s => ({
      id: s.id, kode: s.kode, nama: s.nama, kategori: s.kategori, stok: s.stok,
      harga: moneyText(s.harga), hargaAngka: s.harga
    }));

    const [threadRows] = await pool.query('SELECT * FROM chat_threads ORDER BY COALESCE(last_message_at, created_at) DESC');
    const [messageRows] = await pool.query('SELECT * FROM chat_messages ORDER BY created_at, id');
    data.chats = threadRows.filter(thread => thread.nama_kontak !== '__chatbot_simulation__').map(thread => {
      const messages = messageRows.filter(m => m.thread_id === thread.id).map(m => ({
        id: m.id, sender: m.peran_pengirim, text: m.isi, isi: m.isi, lampiran: m.lampiran || '',
        time: new Date(m.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.'),
        createdAt: m.created_at, isRead: !!m.is_read
      }));
      const last = messages[messages.length - 1];
      return {
        id: `CHAT-${String(thread.id).padStart(3, '0')}`, dbId: thread.id,
        customerId: thread.customer_id, customerNama: thread.nama_kontak,
        customerEmail: thread.email_kontak || '', customerTelepon: thread.no_hp_kontak || '',
        channel: thread.channel, status: thread.status,
        pesanTerakhir: last ? last.text : '', waktu: last ? last.time : '',
        unread: messages.filter(m => m.sender === 'customer' && !m.isRead).length,
        messages
      };
    });

    const [paymentRows] = await pool.query(`
      SELECT pay.*, t.no_tiket, c.nama AS customer_nama, c.email AS customer_email
      FROM pembayaran_servis pay JOIN tiket_servis t ON t.id = pay.tiket_id JOIN users c ON c.id = pay.customer_id
      ORDER BY pay.tanggal_bayar DESC, pay.id DESC`);
    data.pembayaranCustomer = paymentRows.map(p => ({
      id: p.id, tiketId: `#${p.no_tiket}`, customerNama: p.customer_nama, email: p.customer_email,
      nominal: moneyText(p.jumlah), jumlah: p.jumlah, bank: p.bank_tujuan, bukti: p.bukti_file || '',
      status: p.status, tanggal: dateText(p.tanggal_bayar), tanggalISO: isoDate(p.tanggal_bayar), rekeningBankId: p.rekening_bank_id, verifiedAt: isoDate(p.verified_at)
    }));

    const [[settings]] = await pool.query('SELECT * FROM pengaturan_pengguna WHERE user_id = ?', [me.id]);
    if (settings) {
      data.notifSettings = {
        tiketBaru: !!settings.notif_tiket_baru, updateStatus: !!settings.notif_update_status,
        pesanAdmin: !!settings.notif_pesan_admin, pengingatBayar: !!settings.notif_pengingat_bayar,
        bahasa: settings.bahasa, zonaWaktu: settings.zona_waktu
      };
    }
    const [notificationRows] = await pool.query(
      `SELECT n.*, t.no_tiket FROM notifikasi n
       LEFT JOIN tiket_servis t ON t.id=n.tiket_id
       WHERE n.user_id=? ORDER BY n.created_at DESC, n.id DESC LIMIT 100`,
      [me.id]
    );
    data.notifikasi = notificationRows.map(n => ({
      id: n.id, tipe: n.tipe, judul: n.judul, pesan: n.pesan, url: n.url || '',
      tiketId: n.no_tiket ? `#${n.no_tiket}` : '', isRead: !!n.is_read,
      createdAt: isoDate(n.created_at), tanggal: dateText(n.created_at)
    }));

    const [[simThread]] = await pool.query(
      "SELECT id FROM chat_threads WHERE nama_kontak='__chatbot_simulation__' AND channel='Web' ORDER BY id LIMIT 1"
    );
    if (simThread) {
      const [simRows] = await pool.query(
        'SELECT * FROM chat_messages WHERE thread_id=? ORDER BY created_at,id', [simThread.id]
      );
      data.chatbotSimMessages = simRows.map(m => ({
        sender: m.peran_pengirim === 'chatbot' ? 'bot' : 'user',
        text: m.isi,
        time: new Date(m.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.')
      }));
    }
    if (me.role === 'customer') {
      const myEmail = String(me.email).toLowerCase();
      data.tiket = data.tiket.filter(t => String(t.customerEmail || '').toLowerCase() === myEmail);
      const myTicketIds = new Set(data.tiket.map(t => t.id));
      data.sukuCadang = data.sukuCadang.filter(r => myTicketIds.has(r.idTiket));
      data.chats = data.chats.filter(c => c.customerId === me.id || String(c.customerEmail || '').toLowerCase() === myEmail);
      data.pembayaranCustomer = data.pembayaranCustomer.filter(p => String(p.email || '').toLowerCase() === myEmail);
      const visibleEmails = new Set([myEmail, ...data.tiket.map(t => String(t.teknisiEmail || '').toLowerCase()).filter(Boolean)]);
      data.users = data.users.filter(u => visibleEmails.has(String(u.email || '').toLowerCase()));
      data.chatbotSimMessages = [];
    } else if (me.role === 'teknisi') {
      const myEmail = String(me.email).toLowerCase();
      data.tiket = data.tiket.filter(t => !t.teknisiEmail || String(t.teknisiEmail).toLowerCase() === myEmail);
      const visibleTicketIds = new Set(data.tiket.map(t => t.id));
      data.sukuCadang = data.sukuCadang.filter(r => String(r.teknisiEmail || '').toLowerCase() === myEmail);
      data.chats = [];
      data.pembayaranCustomer = data.pembayaranCustomer.filter(p => visibleTicketIds.has(p.tiketId));
      const visibleEmails = new Set([myEmail, ...data.tiket.map(t => String(t.customerEmail || '').toLowerCase()).filter(Boolean)]);
      data.users = data.users.filter(u => visibleEmails.has(String(u.email || '').toLowerCase()));
      data.chatbotSimMessages = [];
    }
    res.json(data);
  } catch (err) { next(err); }
});

async function ensureCustomer(payload) {
  const email = clean(payload.customerEmail || payload.email, 150)?.toLowerCase();
  let user = null;
  if (payload.customerId) user = await findUser(payload.customerId, 'customer');
  if (!user && email) user = await findUser(email, 'customer');
  if (!user && (payload.customerNama || payload.pelanggan || payload.customer)) {
    const [rows] = await pool.query("SELECT * FROM users WHERE role='customer' AND LOWER(nama)=LOWER(?) LIMIT 1",
      [payload.customerNama || payload.pelanggan || payload.customer]);
    user = rows[0] || null;
  }
  if (user) return user;
  const nama = clean(payload.customerNama || payload.pelanggan || payload.customer || 'Pelanggan', 150);
  const safeEmail = email || `${nama.toLowerCase().replace(/[^a-z0-9]/g, '') || 'pelanggan'}${Date.now().toString().slice(-4)}@serviqo.local`;
  let username = clean(payload.customerUsername || safeEmail.split('@')[0], 50).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  if (!username) username = `customer${Date.now().toString().slice(-6)}`;
  const [dup] = await pool.query('SELECT id FROM users WHERE LOWER(username)=? LIMIT 1', [username]);
  if (dup.length) username = `${username}${Date.now().toString().slice(-4)}`;
  const kode = clean(payload.customerId, 20) || `CUST${Date.now().toString().slice(-6)}`;
  const randomHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
  const [result] = await pool.query(
    `INSERT INTO users (kode_pengguna,nama,username,email,no_hp,password_hash,role,alamat)
     VALUES (?,?,?,?,?,?, 'customer', ?)`,
    [kode, nama, username, safeEmail, clean(payload.customerTelepon || payload.telepon || payload.hp,20) || '-', randomHash, clean(payload.alamat)]
  );
  await pool.query('INSERT IGNORE INTO pengaturan_pengguna (user_id) VALUES (?)', [result.insertId]);
  const [rows] = await pool.query('SELECT * FROM users WHERE id=?', [result.insertId]);
  return rows[0];
}

function parseDevice(payload) {
  let jenis = clean(payload.jenisPerangkat || payload.jenis, 50) || 'Laptop';
  const allowed = ['Laptop','MacBook','PC / Komputer','Smartphone / Tablet','Printer / Lainnya'];
  if (!allowed.includes(jenis)) jenis = jenis.toLowerCase().includes('mac') ? 'MacBook' : 'Laptop';
  let merek = clean(payload.merek || payload.merk, 100);
  let model = clean(payload.model, 150);
  const text = clean(payload.perangkat, 200) || '';
  if (!merek || !model) {
    let rest = text.replace(/^(Laptop|MacBook|PC \/ Komputer|Smartphone \/ Tablet|Printer \/ Lainnya)\s+/i, '').trim();
    const known = ['ASUS','Lenovo','Apple','Acer','HP','Dell','MSI','Samsung','Xiaomi'];
    const found = known.find(k => rest.toLowerCase().startsWith(k.toLowerCase()));
    if (found) {
      merek = merek || found;
      model = model || rest.slice(found.length).trim() || rest;
    } else {
      const words = rest.split(/\s+/).filter(Boolean);
      merek = merek || words[0] || 'Laptop';
      model = model || words.slice(1).join(' ') || rest || 'Perangkat';
    }
  }
  if (jenis === 'MacBook' && !model.toLowerCase().includes('macbook')) model = `MacBook ${model}`;
  return { jenis, merek, model };
}

async function upsertTicket(payload, actor) {
  if (!payload || !payload.id) return null;
  const noTiket = String(payload.id).replace(/^#/, '').trim();
  if (!noTiket) return null;
  const [existingRows] = await pool.query('SELECT * FROM tiket_servis WHERE no_tiket=? LIMIT 1', [noTiket]);
  const existing = existingRows[0] || null;
  if (existing && actor?.role === 'customer' && existing.customer_id !== actor.id) {
    throw new Error('Tiket ini bukan milik customer yang sedang login.');
  }
  if (existing && actor?.role === 'teknisi' && existing.teknisi_id && existing.teknisi_id !== actor.id) {
    throw new Error('Tiket ini ditugaskan ke teknisi lain.');
  }
  if (!existing && actor?.role === 'customer') {
    payload = { ...payload, customerId: actor.kode_pengguna, customerEmail: actor.email, customerNama: actor.nama, customerTelepon: actor.no_hp };
  }
  const customer = existing
    ? (await pool.query('SELECT * FROM users WHERE id=?', [existing.customer_id]))[0][0]
    : await ensureCustomer(payload);

  let teknisi = null;
  const teknisiKey = payload.teknisiEmail || payload.teknisiId || payload.teknisiNama || payload.teknisi;
  if (teknisiKey) teknisi = await findUser(teknisiKey, 'teknisi');
  if (!teknisi && existing?.teknisi_id) {
    teknisi = (await pool.query('SELECT * FROM users WHERE id=?', [existing.teknisi_id]))[0][0] || null;
  }

  let perangkatId = existing?.perangkat_id;
  const device = parseDevice(payload);
  const serial = clean(payload.serialNumber || payload.imeiSerial || payload.imei_serial, 100);
  if (!perangkatId) {
    let deviceRow = null;
    if (serial && serial !== '-') {
      deviceRow = (await pool.query('SELECT * FROM perangkat WHERE imei_serial=? LIMIT 1', [serial]))[0][0] || null;
    }
    if (deviceRow) perangkatId = deviceRow.id;
    else {
      const [result] = await pool.query(
        'INSERT INTO perangkat (customer_id,jenis,merek,model,imei_serial,warna,foto) VALUES (?,?,?,?,?,?,?)',
        [customer.id, device.jenis, device.merek, device.model, serial && serial !== '-' ? serial : null,
         clean(payload.warna,50), clean(payload.fotoPerangkat || payload.foto,255)]
      );
      perangkatId = result.insertId;
    }
  } else if (payload.perangkat || payload.jenisPerangkat || payload.merek || payload.merk || payload.model || serial) {
    await pool.query(
      'UPDATE perangkat SET jenis=?, merek=?, model=?, imei_serial=COALESCE(?,imei_serial), warna=COALESCE(?,warna), foto=COALESCE(?,foto) WHERE id=?',
      [device.jenis, device.merek, device.model, serial && serial !== '-' ? serial : null,
       clean(payload.warna,50), clean(payload.fotoPerangkat || payload.foto,255), perangkatId]
    );
  }

  const status = normalizeStatus(payload.status, existing?.status || 'Tiket Baru');
  const estimasi = parseMoney(payload.estimasiBiaya ?? payload.biaya);
  const tanggalMasuk = mysqlDate(payload.tanggalMasuk || payload.tanggal) || mysqlDate(existing?.tanggal_masuk) || mysqlDate(new Date());
  const tanggalSelesai = status === 'Selesai'
    ? (mysqlDate(payload.tglSelesai || payload.tanggalSelesai) || mysqlDate(existing?.tanggal_selesai) || mysqlDate(new Date()))
    : null;
  const approvalRaw = String(payload.statusPersetujuan || payload.persetujuan || payload.persetujuanCustomer || '').toLowerCase();
  let approval = approvalRaw.includes('setuju') && !approvalRaw.includes('menunggu') ? 'Disetujui'
    : approvalRaw.includes('tolak') ? 'Ditolak'
    : approvalRaw.includes('menunggu') ? 'Menunggu'
    : (existing?.status_persetujuan || 'Belum Dikirim');
  const estimateChanged = existing && estimasi !== null && estimasi !== undefined && Number(estimasi) !== Number(existing.estimasi_biaya || 0);
  const diagnosisChanged = existing && payload.hasilDiagnosis !== undefined && clean(payload.hasilDiagnosis,5000) !== (existing.diagnosis || null);
  if (existing && actor?.role !== 'customer' && ['Disetujui','Ditolak'].includes(existing.status_persetujuan) && (estimateChanged || diagnosisChanged) && !approvalRaw) {
    approval = 'Menunggu';
  }
  const sourceRaw = String(payload.sumber || existing?.sumber || 'Web Customer');
  const source = ['Web Customer','Admin','Telepon','WhatsApp','Instagram','Messenger'].includes(sourceRaw) ? sourceRaw : 'Web Customer';

  const values = [
    noTiket, customer.id, perangkatId, teknisi?.id || null,
    actor?.role === 'admin' ? actor.id : (existing?.admin_pembuat_id || null), source,
    clean(payload.keluhan, 5000) || existing?.keluhan || '-',
    status, normalizePriority(payload.prioritas || existing?.prioritas),
    clean(payload.hasilDiagnosis || payload.catatanDiagnosis || payload.diagnosis, 5000) || existing?.diagnosis || null,
    clean(payload.penyebabKerusakan || payload.penyebab, 5000) || existing?.penyebab_kerusakan || null,
    clean(payload.tindakan || payload.tindakanPerbaikan || payload.tindakanDiarahkan, 5000) || existing?.tindakan_diarahkan || null,
    clean(payload.catatanTeknisi || payload.catatanProgres, 5000) || existing?.catatan_teknisi || null,
    estimasi ?? existing?.estimasi_biaya ?? null,
    clean(payload.estimasiWaktu,100) || existing?.estimasi_waktu || null,
    approval, clean(payload.alasanPenolakan,255) || existing?.alasan_penolakan || null,
    existing && existing.status_persetujuan !== approval ? mysqlDate(new Date()) : (existing?.persetujuan_at || (approval !== 'Belum Dikirim' ? mysqlDate(new Date()) : null)),
    tanggalMasuk, tanggalSelesai
  ];
  const [result] = await pool.query(
    `INSERT INTO tiket_servis
      (no_tiket,customer_id,perangkat_id,teknisi_id,admin_pembuat_id,sumber,keluhan,status,prioritas,diagnosis,
       penyebab_kerusakan,tindakan_diarahkan,catatan_teknisi,estimasi_biaya,estimasi_waktu,status_persetujuan,
       alasan_penolakan,persetujuan_at,tanggal_masuk,tanggal_selesai)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE
       customer_id=VALUES(customer_id), perangkat_id=VALUES(perangkat_id), teknisi_id=VALUES(teknisi_id),
       sumber=VALUES(sumber), keluhan=VALUES(keluhan), status=VALUES(status), prioritas=VALUES(prioritas),
       diagnosis=VALUES(diagnosis), penyebab_kerusakan=VALUES(penyebab_kerusakan),
       tindakan_diarahkan=VALUES(tindakan_diarahkan), catatan_teknisi=VALUES(catatan_teknisi),
       estimasi_biaya=VALUES(estimasi_biaya), estimasi_waktu=VALUES(estimasi_waktu),
       status_persetujuan=VALUES(status_persetujuan), alasan_penolakan=VALUES(alasan_penolakan),
       persetujuan_at=VALUES(persetujuan_at), tanggal_selesai=VALUES(tanggal_selesai)`,
    values
  );
  const ticketId = existing?.id || result.insertId;
  if (payload.fotoKerusakan !== undefined) {
    await pool.query('UPDATE tiket_servis SET foto_kerusakan=? WHERE id=?', [clean(payload.fotoKerusakan,255), ticketId]);
  }
  if (!existing || existing.status !== status) {
    await pool.query(
      'INSERT INTO riwayat_status_tiket (tiket_id,user_pengubah_id,status_sebelum,status_sesudah,catatan) VALUES (?,?,?,?,?)',
      [ticketId, actor?.id || null, existing?.status || null, status, clean(payload.catatanStatus,1000)]
    );
  }
  if (!existing) {
    await createNotifications(await adminIds(), {
      tiketId: ticketId, tipe: 'Tiket Baru', judul: 'Tiket baru masuk',
      pesan: `Tiket #${noTiket} baru dibuat dengan status ${status}.`,
      dedupeKey: `ticket-created:${ticketId}`
    });
    if (teknisi?.id) await createNotifications(teknisi.id, {
      tiketId: ticketId, tipe: 'Tiket Baru', judul: 'Tugas servis baru',
      pesan: `Tiket #${noTiket} ditugaskan dengan status ${status}.`,
      dedupeKey: `ticket-created:${ticketId}`
    });
  } else if (existing.status !== status) {
    const recipients = [customer.id, teknisi?.id, ...(await adminIds())];
    await createNotifications(recipients, {
      tiketId: ticketId, tipe: 'Update Status', judul: 'Status tiket berubah',
      pesan: `Tiket #${noTiket} berubah dari ${existing.status} menjadi ${status}.`,
      dedupeKey: `ticket-status:${ticketId}:${existing.status}:${status}:${Date.now()}`
    });
  }
  if (existing && existing.status_persetujuan !== approval && ['Disetujui','Ditolak','Menunggu'].includes(approval)) {
    await createNotifications([teknisi?.id, ...(await adminIds())], {
      tiketId: ticketId, tipe: 'Update Status', judul: 'Persetujuan estimasi berubah',
      pesan: `Persetujuan estimasi tiket #${noTiket}: ${approval}.`,
      dedupeKey: `ticket-approval:${ticketId}:${approval}:${Date.now()}`
    });
  }
  if (payload.qcChecklist || payload.hasilQc || payload.catatanQc) {
    const qc = payload.qcChecklist || {};
    const bool = v => v === undefined ? null : (String(v).toLowerCase().includes('tidak') ? 0 : 1);
    const hasilRaw = String(payload.hasilQc || '').toLowerCase();
    const hasil = hasilRaw.includes('tidak') ? 'Tidak Lulus' : hasilRaw.includes('lulus') ? 'Lulus' : 'Belum Dinilai';
    await pool.query(
      `INSERT INTO quality_control
        (tiket_id,teknisi_id,layar_display,keyboard_trackpad,baterai_pengisian,port_usb_typec,speaker_audio,webcam_mikrofon,wifi_bluetooth,suhu_kipas,hasil,catatan,diperiksa_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,NOW())
       ON DUPLICATE KEY UPDATE teknisi_id=VALUES(teknisi_id), layar_display=VALUES(layar_display),
         keyboard_trackpad=VALUES(keyboard_trackpad), baterai_pengisian=VALUES(baterai_pengisian),
         port_usb_typec=VALUES(port_usb_typec), speaker_audio=VALUES(speaker_audio),
         webcam_mikrofon=VALUES(webcam_mikrofon), wifi_bluetooth=VALUES(wifi_bluetooth),
         suhu_kipas=VALUES(suhu_kipas), hasil=VALUES(hasil), catatan=VALUES(catatan), diperiksa_at=NOW()`,
      [ticketId, teknisi?.id || actor?.id || null, bool(qc.check1), bool(qc.check2), bool(qc.check3), bool(qc.check4),
       bool(qc.check5), bool(qc.check6), bool(qc.check7), bool(qc.check8), hasil, clean(payload.catatanQc,5000)]
    );
  }
  if (payload.statusPembayaran || payload.metodePembayaran || payload.buktiPembayaran) {
    await upsertPayment({
      tiketId: `#${noTiket}`, email: customer.email, nominal: payload.estimasiBiaya || payload.biaya,
      bank: payload.metodePembayaran || 'Transfer Bank', bukti: payload.buktiPembayaran,
      status: payload.statusPembayaran === 'Lunas' ? 'Terverifikasi' : (payload.statusPembayaran || 'Menunggu Verifikasi'), verifikasiAdmin: actor?.role === 'admin',
      tanggal: payload.tanggalPembayaran
    }, actor);
  }
  return ticketId;
}

async function upsertPayment(payload, actor) {
  const noTiket = String(payload.tiketId || payload.idTiket || '').replace(/^#/, '').trim();
  if (!noTiket) return null;
  const [tickets] = await pool.query('SELECT * FROM tiket_servis WHERE no_tiket=? LIMIT 1', [noTiket]);
  if (!tickets.length) throw new Error('Tiket pembayaran tidak ditemukan di database.');
  const ticket = tickets[0];
  if (actor?.role === 'customer' && ticket.customer_id !== actor.id) {
    throw new Error('Pembayaran ini bukan untuk tiket customer yang sedang login.');
  }
  const bank = clean(payload.bank || payload.bank_tujuan,100) || 'Transfer Bank';
  const bukti = clean(payload.bukti || payload.bukti_file,255);
  let [existing] = await pool.query(
    'SELECT * FROM pembayaran_servis WHERE tiket_id=? AND bank_tujuan=? AND COALESCE(bukti_file,\'\')=COALESCE(?,\'\') ORDER BY id DESC LIMIT 1',
    [ticket.id, bank, bukti]
  );
  if (!existing.length && actor?.role === 'admin' && payload.verifikasiAdmin) {
    [existing] = await pool.query(
      'SELECT * FROM pembayaran_servis WHERE tiket_id=? ORDER BY id DESC LIMIT 1', [ticket.id]
    );
    if (!existing.length) throw new Error('Belum ada pembayaran untuk tiket ini di database.');
  }
  const statusRaw = String(payload.status || '').toLowerCase();
  const status = statusRaw.includes('lunas') || statusRaw.includes('terverifikasi') ? 'Terverifikasi'
    : statusRaw.includes('tolak') ? 'Ditolak' : 'Menunggu Verifikasi';
  const amount = parseMoney(payload.nominal ?? payload.jumlah) ?? ticket.estimasi_biaya;
  if (!amount || Number(amount) <= 0) {
    throw new Error('Pembayaran belum dapat dicatat karena estimasi biaya tiket belum ada di database.');
  }
  const rekeningId = Number(payload.rekeningBankId || payload.rekening_bank_id || 0) || null;
  const [rekening] = rekeningId
    ? await pool.query('SELECT id,bank FROM rekening_bank WHERE id=? AND is_active=1 LIMIT 1', [rekeningId])
    : await pool.query('SELECT id,bank FROM rekening_bank WHERE bank LIKE ? AND is_active=1 LIMIT 1', [`%${bank.replace(/^Bank\s+/i,'')}%`]);
  if (!rekening.length && !existing.length) {
    throw new Error('Rekening bank tujuan belum diisi di database. Admin perlu mengisi tabel rekening_bank terlebih dahulu.');
  }
  if (existing.length) {
    await pool.query('UPDATE pembayaran_servis SET jumlah=?, status=?, rekening_bank_id=?, admin_verifikator_id=?, verified_at=? WHERE id=?',
      [amount, status, rekening[0]?.id || existing[0].rekening_bank_id || null, status === 'Terverifikasi' && actor?.role === 'admin' ? actor.id : existing[0].admin_verifikator_id,
       status === 'Terverifikasi' ? mysqlDate(new Date()) : existing[0].verified_at, existing[0].id]);
    if (existing[0].status !== status) {
      await createNotifications([ticket.customer_id, ...(await adminIds())], {
        tiketId: ticket.id, tipe: 'Pengingat Pembayaran', judul: 'Status pembayaran berubah',
        pesan: `Pembayaran tiket #${noTiket}: ${status}.`,
        dedupeKey: `payment-status:${existing[0].id}:${status}:${Date.now()}`
      });
    }
    return existing[0].id;
  }
  const [result] = await pool.query(
    `INSERT INTO pembayaran_servis (tiket_id,customer_id,rekening_bank_id,bank_tujuan,jumlah,bukti_file,status,tanggal_bayar)
     VALUES (?,?,?,?,?,?,?,?)`,
    [ticket.id, ticket.customer_id, rekening[0]?.id || null, bank, amount, bukti, status,
     mysqlDate(payload.tanggal) || mysqlDate(new Date())]
  );
  await createNotifications(await adminIds(), {
    tiketId: ticket.id, tipe: 'Pengingat Pembayaran', judul: 'Bukti pembayaran masuk',
    pesan: `Pembayaran tiket #${noTiket} menunggu verifikasi.`,
    dedupeKey: `payment-created:${result.insertId}`
  });
  return result.insertId;
}

async function syncUsers(value) {
  const list = Array.isArray(value) ? value : [];
  for (const item of list) {
    if (!item || !item.email) continue;
    const email = String(item.email).trim().toLowerCase();
    const existing = await findUser(email);
    const role = ['admin','customer','teknisi'].includes(item.role) ? item.role : (existing?.role || 'customer');
    if (!existing) {
      if (!item.username || !item.password || String(item.password).length < 4) {
        throw new Error('Pengguna baru wajib mempunyai username dan password awal minimal 4 karakter.');
      }
      const [dupUsername] = await pool.query('SELECT id FROM users WHERE LOWER(username)=? LIMIT 1', [String(item.username).trim().toLowerCase()]);
      if (dupUsername.length) throw new Error('Username pengguna baru sudah dipakai.');
      const [dupCode] = item.id ? await pool.query('SELECT id FROM users WHERE kode_pengguna=? LIMIT 1', [clean(item.id,20)]) : [[]];
      if (dupCode.length) throw new Error('Kode pengguna baru sudah dipakai.');
      await pool.query(
        `INSERT INTO users (kode_pengguna,nama,username,email,no_hp,password_hash,role,alamat,foto,spesialisasi,status_teknisi,maks_tugas)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [clean(item.id,20) || `${role.slice(0,4).toUpperCase()}${Date.now().toString().slice(-6)}`,
         clean(item.nama,150) || email.split('@')[0], clean(item.username,50)?.toLowerCase() || email.split('@')[0],
         email, clean(item.hp || item.telepon,20) || '-', await bcrypt.hash(String(item.password),10), role,
         clean(item.alamat), clean(item.foto,1000000), clean(item.spesialisasi,100),
         role === 'teknisi' ? (item.status === 'Tidak Aktif' ? 'Tidak Aktif' : 'Aktif') : null, Number(item.maksTugas || 10)]
      );
      const [[created]] = await pool.query('SELECT id FROM users WHERE LOWER(email)=? LIMIT 1', [email]);
      if (created) await pool.query('INSERT IGNORE INTO pengaturan_pengguna (user_id) VALUES (?)', [created.id]);
    } else {
      const fields = [];
      const params = [];
      const add = (column, val) => { if (val !== undefined && val !== null && val !== '') { fields.push(`${column}=?`); params.push(val); } };
      add('nama', clean(item.nama,150));
      add('username', clean(item.username,50)?.toLowerCase());
      add('no_hp', clean(item.hp || item.telepon,20));
      add('alamat', clean(item.alamat));
      add('foto', clean(item.foto,1000000));
      add('spesialisasi', clean(item.spesialisasi,100));
      if (role === 'teknisi' && item.status) add('status_teknisi', item.status === 'Tidak Aktif' ? 'Tidak Aktif' : 'Aktif');
      if (item.maksTugas) add('maks_tugas', Number(item.maksTugas));
      if (item.password) add('password_hash', await bcrypt.hash(String(item.password),10));
      if (fields.length) {
        params.push(existing.id);
        await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id=?`, params);
      }
    }
  }
}

async function syncProfiles(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  for (const [emailKey, profile] of Object.entries(value)) {
    if (!profile || typeof profile !== 'object') continue;
    const user = await findUser(emailKey);
    if (!user) continue;
    const desiredEmail = clean(profile.displayEmail || profile.email,150)?.toLowerCase();
    if (desiredEmail && desiredEmail !== String(user.email).toLowerCase()) {
      const [dup] = await pool.query('SELECT id FROM users WHERE LOWER(email)=? AND id<>? LIMIT 1', [desiredEmail, user.id]);
      if (dup.length) throw new Error('Email baru sudah dipakai akun lain.');
      await pool.query('UPDATE users SET email=? WHERE id=?', [desiredEmail, user.id]);
      user.email = desiredEmail;
    }
    await syncUsers([{ ...profile, email: user.email, role: user.role }]);
  }
}

async function syncResetPasswords() {
  throw new Error('Reset password tidak boleh dikirim sebagai teks biasa. Gunakan endpoint token reset password.');
}

async function syncStock(value, key) {
  if (key === 'stokSukuCadangUpdates' && value && typeof value === 'object') {
    for (const [kode, stok] of Object.entries(value)) {
      await pool.query('UPDATE suku_cadang SET stok=? WHERE kode=?', [Number(stok) || 0, kode]);
    }
    return;
  }
  const list = Array.isArray(value) ? value : [value];
  for (const item of list) {
    if (!item?.kode || !item?.nama) continue;
    const [[existingStock]] = await pool.query('SELECT id FROM suku_cadang WHERE kode=? LIMIT 1', [String(item.kode).toUpperCase()]);
    const harga = parseMoney(item.hargaAngka ?? item.harga);
    if (!existingStock && (!harga || harga <= 0)) {
      throw new Error('Suku cadang baru wajib mempunyai harga lebih dari 0.');
    }
    await pool.query(
      `INSERT INTO suku_cadang (kode,nama,kategori,stok,harga,is_active) VALUES (?,?,?,?,?,1)
       ON DUPLICATE KEY UPDATE nama=VALUES(nama), kategori=VALUES(kategori), stok=VALUES(stok),
         harga=IF(VALUES(harga)>0, VALUES(harga), harga), is_active=1`,
      [String(item.kode).toUpperCase(), clean(item.nama,150), clean(item.kategori,100) || 'Lainnya',
       Number(item.stok) || 0, harga || 0]
    );
  }
}

async function syncPartRequests(value, actor) {
  const list = Array.isArray(value) ? value : [];
  for (const item of list) {
    if (!item) continue;
    const noTiket = String(item.idTiket || item.tiketId || '').replace(/^#/, '').trim();
    const [tickets] = await pool.query('SELECT * FROM tiket_servis WHERE no_tiket=? LIMIT 1', [noTiket]);
    if (!tickets.length) throw new Error(`Tiket #${noTiket} tidak ditemukan di database.`);
    const ticket = tickets[0];
    if (['Selesai','Dibatalkan'].includes(ticket.status)) throw new Error('Pengajuan suku cadang tidak dapat dibuat untuk tiket selesai/dibatalkan.');
    if (actor?.role === 'teknisi' && ticket.teknisi_id && ticket.teknisi_id !== actor.id) {
      throw new Error('Tiket ini ditugaskan ke teknisi lain.');
    }
    const teknisi = await findUser(item.teknisiEmail || item.teknisi || item.teknisiNama, 'teknisi')
      || (ticket.teknisi_id ? (await pool.query('SELECT * FROM users WHERE id=?', [ticket.teknisi_id]))[0][0] : null)
      || actor;
    if (!teknisi) continue;
    const komponen = clean(item.komponen || item.namaKomponen || item.nama,150) || '-';
    const [stock] = await pool.query('SELECT * FROM suku_cadang WHERE LOWER(nama)=LOWER(?) LIMIT 1', [komponen]);
    const kode = clean(item.id,30) || `REQ-${Date.now()}`;
    const statusRaw = String(item.status || '').toLowerCase();
    const status = statusRaw === 'dibeli' ? 'Dibeli'
      : statusRaw === 'diterima' ? 'Diterima'
      : statusRaw.includes('setuju') && !statusRaw.includes('menunggu') ? 'Disetujui'
      : statusRaw.includes('tolak') ? 'Ditolak' : 'Menunggu Persetujuan';
    const [[existingRequest]] = await pool.query('SELECT id,status FROM pengadaan_suku_cadang WHERE kode_pengajuan=? LIMIT 1', [kode]);
    await pool.query(
      `INSERT INTO pengadaan_suku_cadang
        (kode_pengajuan,tiket_id,suku_cadang_id,nama_komponen,teknisi_id,admin_persetuju_id,jumlah,harga_satuan,status,tanggal_pengajuan,tanggal_persetujuan)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE tiket_id=VALUES(tiket_id), suku_cadang_id=VALUES(suku_cadang_id),
         nama_komponen=VALUES(nama_komponen), teknisi_id=VALUES(teknisi_id),
         admin_persetuju_id=COALESCE(VALUES(admin_persetuju_id),admin_persetuju_id),
         jumlah=VALUES(jumlah), harga_satuan=VALUES(harga_satuan), status=VALUES(status),
         tanggal_persetujuan=COALESCE(VALUES(tanggal_persetujuan),tanggal_persetujuan)`,
      [kode, ticket.id, stock[0]?.id || null, komponen, teknisi.id,
       status === 'Disetujui' && actor?.role === 'admin' ? actor.id : null,
       Number(item.jumlah) || 1, parseMoney(item.harga) || stock[0]?.harga || 0, status,
       (mysqlDate(item.tanggal) || mysqlDate(new Date())).slice(0,10),
       status === 'Disetujui' ? mysqlDate(new Date()) : null]
    );
    if (!existingRequest) {
      await createNotifications(await adminIds(), {
        tiketId: ticket.id, tipe: 'Lainnya', judul: 'Pengajuan suku cadang baru',
        pesan: `Pengajuan ${kode} untuk tiket #${noTiket} menunggu persetujuan.`,
        dedupeKey: `part-request-created:${kode}`
      });
    } else if (existingRequest.status !== status) {
      await createNotifications([teknisi.id, ...(await adminIds())], {
        tiketId: ticket.id, tipe: 'Update Status', judul: 'Status pengadaan berubah',
        pesan: `Pengajuan ${kode}: ${status}.`,
        dedupeKey: `part-request-status:${kode}:${status}:${Date.now()}`
      });
    }
    await pool.query(
      `INSERT INTO detail_tiket_suku_cadang (tiket_id,suku_cadang_id,nama_komponen,jumlah,harga_satuan,ketersediaan,status_penggunaan)
       SELECT ?,?,?,?,?,?, 'Dibutuhkan' FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM detail_tiket_suku_cadang WHERE tiket_id=? AND LOWER(nama_komponen)=LOWER(?))`,
      [ticket.id, stock[0]?.id || null, komponen, Number(item.jumlah) || 1,
       parseMoney(item.harga) || stock[0]?.harga || 0,
       stock[0]?.stok > 0 ? 'Tersedia' : 'Menunggu Pengadaan', ticket.id, komponen]
    );
  }
}

async function syncPartUpdates(value, actor) {
  if (!value || typeof value !== 'object') return;
  for (const [key, changes] of Object.entries(value)) {
    if (!changes || typeof changes !== 'object') continue;
    let rows;
    if (/^REQ-/i.test(key)) {
      [rows] = await pool.query('SELECT * FROM pengadaan_suku_cadang WHERE kode_pengajuan=? LIMIT 1', [key]);
    } else {
      const parts = key.split('_');
      const noTiket = String(parts[0] || '').replace(/^#/, '');
      const komponen = parts[1] || changes.komponen || '';
      [rows] = await pool.query(
        `SELECT r.* FROM pengadaan_suku_cadang r JOIN tiket_servis t ON t.id=r.tiket_id
         WHERE t.no_tiket=? AND LOWER(r.nama_komponen)=LOWER(?) LIMIT 1`, [noTiket, komponen]);
    }
    if (!rows?.length) continue;
    const statusRaw = String(changes.status || '').toLowerCase();
    if (!statusRaw) continue;
    const status = statusRaw === 'dibeli' ? 'Dibeli'
      : statusRaw === 'diterima' ? 'Diterima'
      : statusRaw.includes('setuju') && !statusRaw.includes('menunggu') ? 'Disetujui'
      : statusRaw.includes('tolak') ? 'Ditolak' : 'Menunggu Persetujuan';
    await pool.query(
      'UPDATE pengadaan_suku_cadang SET status=?, admin_persetuju_id=?, tanggal_persetujuan=? WHERE id=?',
      [status, status === 'Disetujui' && actor?.role === 'admin' ? actor.id : rows[0].admin_persetuju_id,
       status === 'Disetujui' ? mysqlDate(new Date()) : rows[0].tanggal_persetujuan, rows[0].id]
    );
    if (rows[0].status !== status) {
      await createNotifications([rows[0].teknisi_id, ...(await adminIds())], {
        tiketId: rows[0].tiket_id, tipe: 'Update Status', judul: 'Status pengadaan berubah',
        pesan: `Pengajuan ${rows[0].kode_pengajuan}: ${status}.`,
        dedupeKey: `part-request-status:${rows[0].kode_pengajuan}:${status}:${Date.now()}`
      });
    }
  }
}

async function syncChatThreads(value, actor) {
  const entries = Array.isArray(value)
    ? value.map((v, i) => [v.customerEmail || v.email || String(i), v])
    : Object.entries(value || {});
  for (const [key, thread] of entries) {
    if (!thread || typeof thread !== 'object') continue;
    const threadData = Array.isArray(thread) ? { messages: thread } : thread;
    const email = clean(threadData.customerEmail || threadData.email || (String(key).includes('@') ? key : ''),150)?.toLowerCase();
    const customer = email ? await findUser(email, 'customer') : null;
    const nama = clean(threadData.customerNama || threadData.nama || customer?.nama || 'Pelanggan',150);
    const channelRaw = String(threadData.channel || 'Web');
    const channel = ['Web','WhatsApp','Instagram','Messenger','Telepon'].includes(channelRaw) ? channelRaw : 'Web';
    const numericThreadId = /^CHAT-(\d+)$/i.test(String(key)) ? Number(String(key).match(/\d+/)[0]) : null;
    let [rows] = numericThreadId
      ? await pool.query('SELECT * FROM chat_threads WHERE id=? LIMIT 1', [numericThreadId])
      : email
      ? await pool.query('SELECT * FROM chat_threads WHERE LOWER(email_kontak)=? AND channel=? ORDER BY id DESC LIMIT 1', [email, channel])
      : await pool.query('SELECT * FROM chat_threads WHERE nama_kontak=? AND channel=? ORDER BY id DESC LIMIT 1', [nama, channel]);
    let threadId = rows[0]?.id;
    if (!threadId) {
      const [result] = await pool.query(
        'INSERT INTO chat_threads (customer_id,admin_id,nama_kontak,no_hp_kontak,email_kontak,channel,status) VALUES (?,?,?,?,?,?,?)',
        [customer?.id || null, actor?.role === 'admin' ? actor.id : null, nama,
         clean(threadData.customerTelepon || threadData.telepon || threadData.noHp,20), email, channel, 'Terbuka']
      );
      threadId = result.insertId;
    }
    const messages = Array.isArray(threadData.messages) ? threadData.messages : [];
    for (const message of messages) {
      const text = clean(message.text || message.isi, 5000);
      if (!text) continue;
      const senderRaw = String(message.sender || message.peran || '').toLowerCase();
      const sender = ['customer','admin','teknisi','chatbot','sistem'].includes(senderRaw)
        ? senderRaw : (senderRaw === 'right' ? 'admin' : 'customer');
      const [dup] = await pool.query(
        'SELECT id FROM chat_messages WHERE thread_id=? AND peran_pengirim=? AND isi=? LIMIT 1',
        [threadId, sender, text]
      );
      if (!dup.length) {
        const [inserted] = await pool.query(
          'INSERT INTO chat_messages (thread_id,pengirim_id,peran_pengirim,isi,lampiran,is_read) VALUES (?,?,?,?,?,?)',
          [threadId, sender === 'customer' ? customer?.id || null : actor?.id || null, sender, text,
           clean(message.lampiran,255), sender === 'admin' ? 1 : 0]
        );
        if (sender === 'customer') {
          await createNotifications(await adminIds(), {
            tipe: 'Pesan Admin', judul: 'Pesan customer baru', pesan: 'Ada pesan chat baru dari customer.',
            dedupeKey: `chat-message:${inserted.insertId}`
          });
        } else if (sender === 'admin' && customer?.id) {
          await createNotifications(customer.id, {
            tipe: 'Pesan Admin', judul: 'Pesan dari admin', pesan: 'Admin mengirim pesan chat baru.',
            dedupeKey: `chat-message:${inserted.insertId}`
          });
        }
      }
    }
    await pool.query('UPDATE chat_threads SET last_message_at=NOW(), admin_id=COALESCE(admin_id,?) WHERE id=?',
      [actor?.role === 'admin' ? actor.id : null, threadId]);
  }
}

app.post('/api/sync/:key', requireAuth, async (req, res, next) => {
  try {
    const key = req.params.key;
    const value = req.body?.value;
    const adminOnlyKeys = ['stokSukuCadangTambahan','stokSukuCadangUpdates','serviceCenterInfo','chatbotConfig','chatbotSimMessages'];
    if (adminOnlyKeys.includes(key) && req.user.role !== 'admin') {
      return res.status(403).json({ ok: false, message: 'Data ini hanya dapat diubah admin.' });
    }
    if (['serviqo_registered_users','registeredUsers','registeredCustomers','teknisiTambahan'].includes(key) && req.user.role !== 'admin') {
      const list = Array.isArray(value) ? value : [];
      const ownEmail = String(req.user.email).toLowerCase();
      if (list.some(item => String(item?.email || '').toLowerCase() !== ownEmail)) {
        return res.status(403).json({ ok: false, message: 'Pengguna hanya dapat mengubah akunnya sendiri.' });
      }
    }
    if (['adminProfiles','teknisiProfiles','customerProfiles','teknisiUpdates'].includes(key) && req.user.role !== 'admin') {
      const ownEmail = String(req.user.email).toLowerCase();
      if (Object.keys(value || {}).some(email => String(email).toLowerCase() !== ownEmail)) {
        return res.status(403).json({ ok: false, message: 'Pengguna hanya dapat mengubah profilnya sendiri.' });
      }
    }
    if (['chatAdminThreads','omnichannelChats'].includes(key) && req.user.role === 'teknisi') {
      return res.status(403).json({ ok: false, message: 'Chat customer hanya dapat diubah customer/admin.' });
    }
    if (['chatAdminThreads','omnichannelChats'].includes(key) && req.user.role === 'customer') {
      const entries = Array.isArray(value) ? value : Object.values(value || {});
      const ownEmail = String(req.user.email).toLowerCase();
      if (entries.some(thread => String(thread?.customerEmail || thread?.email || '').toLowerCase() !== ownEmail)) {
        return res.status(403).json({ ok: false, message: 'Customer hanya dapat mengubah chatnya sendiri.' });
      }
    }
    if (['serviqo_registered_users','registeredUsers','registeredCustomers','teknisiTambahan'].includes(key)) {
      await syncUsers(value);
    } else if (['adminProfiles','teknisiProfiles','customerProfiles','teknisiUpdates'].includes(key)) {
      await syncProfiles(value);
    } else if (key === 'resetPasswords') {
      await syncResetPasswords(value);
    } else if (key === 'tiketTambahan') {
      for (const ticket of Array.isArray(value) ? value : []) await upsertTicket(ticket, req.user);
    } else if (key === 'tiketUpdates') {
      for (const [id, changes] of Object.entries(value || {})) {
        const noTiket = String(id).replace(/^#/, '');
        const [rows] = await pool.query('SELECT no_tiket FROM tiket_servis WHERE no_tiket=? LIMIT 1', [noTiket]);
        if (rows.length) await upsertTicket({ id, ...changes }, req.user);
      }
    } else if (key === 'sukuCadangTambahan') {
      await syncPartRequests(value, req.user);
    } else if (['sukuCadangUpdates','sukuCadangRequestUpdates'].includes(key)) {
      await syncPartUpdates(value, req.user);
    } else if (['stokSukuCadangTambahan','stokSukuCadangUpdates'].includes(key)) {
      await syncStock(value, key);
    } else if (['chatAdminThreads','omnichannelChats'].includes(key)) {
      await syncChatThreads(value, req.user);
    } else if (key === 'pembayaranCustomer') {
      for (const payment of Array.isArray(value) ? value : []) await upsertPayment(payment, req.user);
    } else if (key === 'serviceCenterInfo' && value) {
      await pool.query(
        `INSERT INTO service_center (id,nama,telepon,email,alamat,jam_operasional,logo) VALUES (1,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE nama=VALUES(nama), telepon=VALUES(telepon), email=VALUES(email),
           alamat=VALUES(alamat), jam_operasional=VALUES(jam_operasional), logo=VALUES(logo)`,
        [clean(value.nama,150), clean(value.telepon,20), clean(value.email,150), clean(value.alamat),
         clean(value.jamOperasional || value.jam_operasional,100), clean(value.logo,1000000)]
      );
    } else if (key === 'chatbotConfig' && value) {
      await pool.query(
        `INSERT INTO chatbot_config (id,nama,deskripsi,instruksi,is_active) VALUES (1,?,?,?,?)
         ON DUPLICATE KEY UPDATE nama=VALUES(nama), deskripsi=VALUES(deskripsi),
           instruksi=VALUES(instruksi), is_active=VALUES(is_active)`,
        [clean(value.nama || value.name || value.botName,150) || '', clean(value.deskripsi || value.description || value.welcomeMessage,5000),
         clean(value.instruksi || value.deskripsi || value.description || value.welcomeMessage,5000), value.aktif === false || value.active === false || value.isActive === false ? 0 : 1]
      );
    } else if (key === 'notifSettings' && value) {
      const settingValue = value.tiketBaru !== undefined ? value : (Object.values(value).find(v => v && typeof v === 'object') || {});
      await pool.query(
        `INSERT INTO pengaturan_pengguna
          (user_id,notif_tiket_baru,notif_update_status,notif_pesan_admin,notif_pengingat_bayar,bahasa,zona_waktu)
         VALUES (?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE notif_tiket_baru=VALUES(notif_tiket_baru),
           notif_update_status=VALUES(notif_update_status), notif_pesan_admin=VALUES(notif_pesan_admin),
           notif_pengingat_bayar=VALUES(notif_pengingat_bayar), bahasa=VALUES(bahasa), zona_waktu=VALUES(zona_waktu)`,
        [req.user.id, settingValue.tiketBaru === false ? 0 : 1, settingValue.updateStatus === false ? 0 : 1,
         settingValue.pesanAdmin === false ? 0 : 1, settingValue.pengingatBayar === false ? 0 : 1,
         String(settingValue.bahasa || '').toLowerCase() === 'en' ? 'en' : 'id',
         settingValue.zonaWaktu === 'WITA' || settingValue.zonaWaktu === 'Asia/Makassar' ? 'Asia/Makassar' : settingValue.zonaWaktu === 'WIT' || settingValue.zonaWaktu === 'Asia/Jayapura' ? 'Asia/Jayapura' : 'Asia/Jakarta']
      );
    } else if (key === 'chatbotSimMessages') {
      const messages = Array.isArray(value) ? value : [];
      let [[thread]] = await pool.query(
        "SELECT id FROM chat_threads WHERE nama_kontak='__chatbot_simulation__' AND channel='Web' ORDER BY id LIMIT 1"
      );
      if (!thread) {
        const [created] = await pool.query(
          "INSERT INTO chat_threads (admin_id,nama_kontak,channel,status) VALUES (?, '__chatbot_simulation__', 'Web', 'Terbuka')",
          [req.user.role === 'admin' ? req.user.id : null]
        );
        thread = { id: created.insertId };
      }
      await pool.query('DELETE FROM chat_messages WHERE thread_id=?', [thread.id]);
      for (const message of messages.slice(-100)) {
        const text = clean(message.text || message.isi, 5000);
        if (!text) continue;
        const sender = String(message.sender || '').toLowerCase() === 'bot' ? 'chatbot' : 'customer';
        await pool.query(
          'INSERT INTO chat_messages (thread_id,pengirim_id,peran_pengirim,isi,is_read) VALUES (?,?,?,?,1)',
          [thread.id, sender === 'customer' ? req.user.id : null, sender, text]
        );
      }
      await pool.query('UPDATE chat_threads SET last_message_at=NOW() WHERE id=?', [thread.id]);
    } else if (key === 'notifikasiUpdates') {
      const ids = Array.isArray(value?.ids) ? value.ids.map(Number).filter(Boolean) : [];
      if (value?.markAllRead) {
        await pool.query('UPDATE notifikasi SET is_read=1, read_at=NOW() WHERE user_id=? AND is_read=0', [req.user.id]);
      } else if (ids.length) {
        await pool.query(
          `UPDATE notifikasi SET is_read=1, read_at=NOW() WHERE user_id=? AND id IN (${ids.map(() => '?').join(',')})`,
          [req.user.id, ...ids]
        );
      }
    } else {
      return res.status(400).json({ ok: false, message: `Kunci sinkronisasi tidak dikenal: ${key}` });
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

app.post('/api/notifikasi/read', requireAuth, async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (req.body?.markAllRead) {
      await pool.query('UPDATE notifikasi SET is_read=1, read_at=NOW() WHERE user_id=? AND is_read=0', [req.user.id]);
    } else if (ids.length) {
      await pool.query(
        `UPDATE notifikasi SET is_read=1, read_at=NOW() WHERE user_id=? AND id IN (${ids.map(() => '?').join(',')})`,
        [req.user.id, ...ids]
      );
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

app.post('/api/upload', requireAuth, express.raw({ type: ['image/jpeg','image/png','image/webp'], limit: '5mb' }), async (req, res, next) => {
  try {
    if (!req.body?.length) return res.status(400).json({ ok: false, message: 'File gambar kosong.' });
    const original = path.basename(String(req.headers['x-file-name'] || 'gambar.jpg')).replace(/[^a-zA-Z0-9._-]/g, '_');
    const filename = `${Date.now()}-${original}`;
    fs.writeFileSync(path.join(UPLOADS, filename), req.body);
    res.json({ ok: true, filename, path: `/uploads/${filename}` });
  } catch (err) { next(err); }
});

app.use('/uploads', express.static(UPLOADS));
app.use(express.static(ROOT, { index: false }));
app.get('/', (req, res) => {
  res.type('html').send(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>ServiQo</title></head>
  <body style="font-family:Arial,sans-serif;padding:40px"><h1>ServiQo</h1>
  <p><a href="/customer/login_customer.html">Login Customer</a></p>
  <p><a href="/admin/login_admin.html">Login Admin</a></p>
  <p><a href="/teknisi/login_teknisi.html">Login Teknisi</a></p></body></html>`);
});

app.use((err, req, res, next) => {
  console.error(err);
  const message = err.code === 'ECONNREFUSED'
    ? 'Database Laragon belum menyala. Klik Start All di Laragon, lalu coba lagi.'
    : err.code === 'ER_BAD_DB_ERROR'
      ? 'Database serviqo belum ada. Import database/database_serviqo_laragon.sql ke Laragon terlebih dahulu.'
      : err.message || 'Terjadi kesalahan pada backend.';
  res.status(500).json({ ok: false, message });
});

app.listen(PORT, async () => {
  console.log(`ServiQo backend berjalan di http://localhost:${PORT}`);
  try {
    const [[db]] = await pool.query('SELECT DATABASE() AS nama');
    await ensureCompatibilitySchema();
    console.log(`Database Laragon terhubung: ${db.nama}`);
  } catch (err) {
    console.error('Database belum terhubung. Pastikan Laragon Start All dan SQL sudah diimport.');
    console.error(err.message);
  }
});
