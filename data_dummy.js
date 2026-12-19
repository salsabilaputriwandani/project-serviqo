// =========================================================================
// SERVIQO DATABASE CONNECTOR
// Nama file dipertahankan agar seluruh halaman lama tetap bisa memanggilnya,
// tetapi isinya bukan data dummy lagi.
// Alur: frontend -> backend http://localhost:3000 -> database Laragon serviqo
// =========================================================================

const SERVIQO_API_BASE = (window.location.port === "3000")
    ? window.location.origin
    : "http://localhost:3000";

const __serviqoOriginalSetItem = localStorage.setItem.bind(localStorage);
const __serviqoOriginalRemoveItem = localStorage.removeItem.bind(localStorage);
let __serviqoSeeding = false;
const __serviqoLastSync = {};

function __serviqoSession() {
    try { return JSON.parse(localStorage.getItem("userLogin")) || null; }
    catch (e) { return null; }
}

function __serviqoRequest(method, path, body) {
    try {
        const xhr = new XMLHttpRequest();
        xhr.open(method, SERVIQO_API_BASE + path, false); // sinkron agar halaman lama tetap bekerja
        xhr.setRequestHeader("Content-Type", "application/json");
        const session = __serviqoSession();
        if (session && session.token) xhr.setRequestHeader("Authorization", "Bearer " + session.token);
        xhr.send(body === undefined ? null : JSON.stringify(body));
        let data = {};
        try { data = JSON.parse(xhr.responseText || "{}"); } catch (e) {}
        if (xhr.status >= 200 && xhr.status < 300) return { ok: true, status: xhr.status, data };
        return { ok: false, status: xhr.status, data, message: data.message || "Backend ServiQo tidak merespons." };
    } catch (e) {
        return {
            ok: false, status: 0, data: {},
            message: "Backend belum menyala. Nyalakan Laragon (Start All), lalu jalankan backend dengan npm start di folder backend."
        };
    }
}

let __serviqoBootstrapOk = false;
function __serviqoBootstrap() {
    const result = __serviqoRequest("GET", "/api/bootstrap");
    const session = __serviqoSession();
    if (result.ok && session && session.token && !result.data.authenticated) {
        window.SERVIQO_BACKEND_ERROR = "Sesi login sudah tidak valid. Silakan login kembali.";
        return {
            users: [], tiket: [], sukuCadang: [], stokSukuCadang: [], chats: [],
            produk: result.data.produk || [], layanan: result.data.layanan || [], rekeningBank: result.data.rekeningBank || [],
            serviceCenterInfo: result.data.serviceCenterInfo || {}, chatbotConfig: result.data.chatbotConfig || {},
            pembayaranCustomer: [], notifSettings: null, notifikasi: [], chatbotSimMessages: []
        };
    }
    if (!result.ok) {
        window.SERVIQO_BACKEND_ERROR = result.message;
        console.warn("[ServiQo]", result.message);
        return {
            users: [], tiket: [], sukuCadang: [], stokSukuCadang: [], chats: [],
            produk: [], layanan: [], rekeningBank: [], serviceCenterInfo: {},
            chatbotConfig: {}, pembayaranCustomer: [], notifSettings: null, notifikasi: [], chatbotSimMessages: []
        };
    }
    __serviqoBootstrapOk = true;
    return result.data;
}

const __serviqoData = __serviqoBootstrap();

const DATA_SERVIQO = {
    users: __serviqoData.users || [],
    tiket: __serviqoData.tiket || [],
    sukuCadang: __serviqoData.sukuCadang || [],
    stokSukuCadang: __serviqoData.stokSukuCadang || [],
    chats: __serviqoData.chats || [],
    produk: __serviqoData.produk || [],
    layanan: __serviqoData.layanan || [],
    rekeningBank: __serviqoData.rekeningBank || [],
    serviceCenterInfo: __serviqoData.serviceCenterInfo || {},
    chatbotConfig: __serviqoData.chatbotConfig || {},
    notifikasi: __serviqoData.notifikasi || [],
    pembayaranCustomer: __serviqoData.pembayaranCustomer || [],
    chatbotSimMessages: __serviqoData.chatbotSimMessages || []
};
DATA_SERVIQO.teknisi = DATA_SERVIQO.users.filter(u => u.role === "teknisi");
DATA_SERVIQO.riwayat = DATA_SERVIQO.tiket.filter(t => ["selesai","dibatalkan"].includes(String(t.status).toLowerCase()));

function __serviqoSeedLocalStorage() {
    __serviqoSeeding = true;
    try {
        const users = DATA_SERVIQO.users;
        const profiles = { admin: {}, teknisi: {}, customer: {} };
        users.forEach(u => {
            if (profiles[u.role]) profiles[u.role][String(u.email).toLowerCase()] = { ...u };
        });

        const chatAdminThreads = {};
        const omnichannelChats = {};
        DATA_SERVIQO.chats.forEach(chat => {
            if (chat.customerEmail) {
                chatAdminThreads[String(chat.customerEmail).toLowerCase()] = {
                    customerNama: chat.customerNama,
                    customerEmail: chat.customerEmail,
                    channel: chat.channel,
                    messages: chat.messages || []
                };
            }
            omnichannelChats[chat.id] = (chat.messages || []).map(m => ({
                sender: m.sender === "admin" ? "right" : "left",
                text: m.text,
                time: m.time
            }));
        });

        const session = __serviqoSession();
        const notif = __serviqoData.notifSettings;
        const notifSettings = {};
        if (session && notif) {
            const pageSettings = {
                tiketBaru: notif.tiketBaru,
                updateStatus: notif.updateStatus,
                pesanAdmin: notif.pesanAdmin,
                pengingatBayar: notif.pengingatBayar,
                bahasa: notif.bahasa === "en" ? "EN" : "ID",
                zonaWaktu: notif.zonaWaktu === "Asia/Makassar" ? "WITA" : notif.zonaWaktu === "Asia/Jayapura" ? "WIT" : "WIB"
            };
            const email = String(session.accountEmail || session.email || "").toLowerCase();
            if (email) notifSettings[email] = pageSettings;
        }

        const chatbot = DATA_SERVIQO.chatbotConfig || {};
        const mirrors = {
            serviqo_registered_users: users,
            registeredUsers: users,
            registeredCustomers: users.filter(u => u.role === "customer"),
            teknisiTambahan: users.filter(u => u.role === "teknisi"),
            adminProfiles: profiles.admin,
            teknisiProfiles: profiles.teknisi,
            customerProfiles: profiles.customer,
            teknisiUpdates: {},
            tiketTambahan: DATA_SERVIQO.tiket,
            tiketUpdates: {},
            sukuCadangTambahan: DATA_SERVIQO.sukuCadang,
            sukuCadangUpdates: {},
            sukuCadangRequestUpdates: {},
            stokSukuCadangTambahan: DATA_SERVIQO.stokSukuCadang,
            stokSukuCadangUpdates: {},
            chatAdminThreads,
            omnichannelChats,
            pembayaranCustomer: __serviqoData.pembayaranCustomer || [],
            serviceCenterInfo: DATA_SERVIQO.serviceCenterInfo,
            chatbotConfig: {
                active: chatbot.aktif !== false,
                isActive: chatbot.aktif !== false,
                name: chatbot.nama || "",
                botName: chatbot.nama || "",
                description: chatbot.deskripsi || chatbot.instruksi || "",
                welcomeMessage: chatbot.deskripsi || chatbot.instruksi || ""
            },
            notifSettings,
            chatbotSimMessages: DATA_SERVIQO.chatbotSimMessages,
            notifikasi: DATA_SERVIQO.notifikasi
        };
        Object.entries(mirrors).forEach(([key, value]) => {
            __serviqoOriginalSetItem(key, JSON.stringify(value));
        });
    } finally {
        __serviqoSeeding = false;
    }
}

const __serviqoSyncKeys = new Set([
    "serviqo_registered_users", "registeredUsers", "registeredCustomers", "teknisiTambahan",
    "adminProfiles", "teknisiProfiles", "customerProfiles", "teknisiUpdates",
    "tiketTambahan", "tiketUpdates", "sukuCadangTambahan", "sukuCadangUpdates",
    "sukuCadangRequestUpdates", "stokSukuCadangTambahan", "stokSukuCadangUpdates",
    "chatAdminThreads", "omnichannelChats", "pembayaranCustomer", "serviceCenterInfo",
    "chatbotConfig", "notifSettings", "chatbotSimMessages", "notifikasiUpdates"
]);


function __serviqoSanitizeMirror(rawValue) {
    try {
        const value = JSON.parse(rawValue);
        const strip = item => {
            if (Array.isArray(item)) return item.map(strip);
            if (item && typeof item === "object") {
                const copy = {};
                Object.entries(item).forEach(([k, v]) => {
                    if (/^(password|passBaru|newPassword|confirmPassword|passwordBaru)$/i.test(k)) return;
                    copy[k] = strip(v);
                });
                return copy;
            }
            return item;
        };
        return JSON.stringify(strip(value));
    } catch (e) { return rawValue; }
}
let __serviqoLastSyncError = "";
function __serviqoSync(key, rawValue) {
    if (__serviqoSeeding || !__serviqoSyncKeys.has(key)) return true;
    const session = __serviqoSession();
    // Register dan lupa password ditangani endpoint auth tersendiri.
    if (!session || !session.token) {
        __serviqoLastSyncError = "Data belum tersimpan ke database karena sesi login tidak ditemukan. Silakan login kembali.";
        window.SERVIQO_BACKEND_ERROR = __serviqoLastSyncError;
        return false;
    }
    if (__serviqoLastSync[key] === rawValue) return;
    let value;
    try { value = JSON.parse(rawValue); } catch (e) { __serviqoLastSyncError = 'Data yang akan disimpan tidak valid.'; return false; }
    const result = __serviqoRequest("POST", "/api/sync/" + encodeURIComponent(key), { value });
    if (result.ok) {
        __serviqoLastSync[key] = rawValue;
        __serviqoLastSyncError = "";
        window.SERVIQO_BACKEND_ERROR = "";
        return true;
    }
    __serviqoLastSyncError = result.message || "Data gagal tersimpan ke database.";
    console.warn("[ServiQo] Gagal menyimpan ke database:", key, __serviqoLastSyncError);
    window.SERVIQO_BACKEND_ERROR = __serviqoLastSyncError;
    if (window.__serviqoLastAlertedSyncError !== __serviqoLastSyncError) {
        window.__serviqoLastAlertedSyncError = __serviqoLastSyncError;
        alert("Data belum tersimpan ke database: " + __serviqoLastSyncError);
    }
    return false;
}

// Halaman lama banyak yang menyimpan langsung ke localStorage.
// Setiap penyimpanan data penting diteruskan ke backend/database.
localStorage.setItem = function (key, value) {
    const ok = __serviqoSync(String(key), String(value));
    // Cermin browser hanya diperbarui setelah backend menerima data utama.
    // Kunci pilihan halaman tetap langsung disimpan lokal.
    if (ok || !__serviqoSyncKeys.has(String(key))) {
        __serviqoOriginalSetItem(key, __serviqoSyncKeys.has(String(key)) ? __serviqoSanitizeMirror(String(value)) : value);
    }
    return ok;
};
localStorage.removeItem = function (key) {
    __serviqoOriginalRemoveItem(key);
    if (String(key) === "userLogin") {
        [
            ...__serviqoSyncKeys, "notifikasi", "selectedTicketId", "selectedTiketId",
            "selectedRiwayatId", "selectedBayarTiket", "selectedInboxCustomer",
            "selectedProductQuery", "selectedServicePreset"
        ].forEach(k => __serviqoOriginalRemoveItem(k));
    }
};

if (__serviqoBootstrapOk) __serviqoSeedLocalStorage();

const ServiQoDB = {
    apiBase: SERVIQO_API_BASE,
    getLastSyncError() { return __serviqoLastSyncError || window.SERVIQO_BACKEND_ERROR || ""; },
    assertSyncOk() {
        const message = this.getLastSyncError();
        if (message) throw new Error(message);
        return true;
    },
    getNotifications() { return (DATA_SERVIQO.notifikasi || []).slice(); },
    markNotificationsRead(ids) {
        const result = __serviqoRequest("POST", "/api/notifikasi/read", { ids: ids || [] });
        if (!result.ok) throw new Error(result.message);
        const wanted = new Set((ids || []).map(Number));
        DATA_SERVIQO.notifikasi.forEach(n => { if (wanted.has(Number(n.id))) n.isRead = true; });
        return true;
    },
    markAllNotificationsRead() {
        const result = __serviqoRequest("POST", "/api/notifikasi/read", { markAllRead: true });
        if (!result.ok) throw new Error(result.message);
        DATA_SERVIQO.notifikasi.forEach(n => { n.isRead = true; });
        return true;
    },

    getJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) { return fallback; }
    },
    setJSON(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    },
    normalizeTicketId(id) {
        return String(id || "").trim().toLowerCase().replace(/^#/, "");
    },
    getAllUsers() {
        return DATA_SERVIQO.users.slice();
    },
    registerUser(payload) {
        const result = __serviqoRequest("POST", "/api/auth/register", payload || {});
        if (!result.ok) return { ok: false, message: result.message };
        return { ok: true, user: result.data.user, message: result.data.message };
    },
    loginUser(identifier, password, expectedRole) {
        const result = __serviqoRequest("POST", "/api/auth/login", {
            identifier, password, role: expectedRole
        });
        if (!result.ok) return { ok: false, message: result.message };
        __serviqoOriginalSetItem("userLogin", JSON.stringify(result.data.user));
        return { ok: true, user: result.data.user };
    },
    getGoogleConfig() {
        const result = __serviqoRequest("GET", "/api/auth/google/config");
        if (!result.ok) return { ok: false, configured: false, clientId: "", message: result.message };
        return {
            ok: true,
            configured: Boolean(result.data.configured && result.data.clientId),
            clientId: result.data.clientId || ""
        };
    },
    loginWithGoogle(credential) {
        const result = __serviqoRequest("POST", "/api/auth/google", { credential });
        if (!result.ok) return { ok: false, message: result.message };
        __serviqoOriginalSetItem("userLogin", JSON.stringify(result.data.user));
        return {
            ok: true,
            user: result.data.user,
            created: Boolean(result.data.created),
            linkedExisting: Boolean(result.data.linkedExisting),
            message: result.data.message
        };
    },
    requestPasswordReset(identifier, role) {
        const result = __serviqoRequest("POST", "/api/auth/request-password-reset", { identifier, role });
        if (!result.ok) return { ok: false, message: result.message };
        return { ok: true, resetToken: result.data.resetToken, expiresInMinutes: result.data.expiresInMinutes, message: result.data.message };
    },
    resetPassword(identifier, newPassword, resetToken, role) {
        const result = __serviqoRequest("POST", "/api/auth/reset-password", { identifier, newPassword, resetToken, role });
        if (!result.ok) return { ok: false, message: result.message };
        return { ok: true, message: result.data.message };
    },
    changePassword(oldPassword, newPassword) {
        const result = __serviqoRequest("POST", "/api/auth/change-password", { oldPassword, newPassword });
        return result.ok ? { ok: true } : { ok: false, message: result.message };
    },
    getAllTickets() {
        const tambahan = this.getJSON("tiketTambahan", []);
        const updates = this.getJSON("tiketUpdates", {});
        const map = new Map();
        [...tambahan, ...DATA_SERVIQO.tiket].forEach(t => {
            if (!t || !t.id) return;
            const norm = this.normalizeTicketId(t.id);
            if (map.has(norm)) return;
            map.set(norm, { ...t, ...(updates[t.id] || updates[norm] || updates["#" + norm] || {}) });
        });
        return Array.from(map.values());
    },
    addTicket(ticketData) {
        const all = this.getAllTickets();
        let maxNum = 1000;
        all.forEach(t => {
            const num = parseInt(String(t.id || "").replace(/[^\d]/g, ""), 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
        });
        const session = __serviqoSession() || {};
        const newTicket = {
            ...ticketData,
            id: ticketData.id || `#${maxNum + 1}`,
            customerId: ticketData.customerId || (session.role === "customer" ? session.id || "" : ""),
            customerNama: ticketData.customerNama || ticketData.pelanggan || (session.role === "customer" ? session.nama || "" : ""),
            pelanggan: ticketData.customerNama || ticketData.pelanggan || (session.role === "customer" ? session.nama || "" : ""),
            customerUsername: ticketData.customerUsername || (session.role === "customer" ? session.username || "" : ""),
            customerEmail: String(ticketData.customerEmail || (session.role === "customer" ? session.accountEmail || session.email || "" : "")).toLowerCase(),
            customerTelepon: ticketData.customerTelepon || (session.role === "customer" ? session.hp || session.telepon || "" : ""),
            perangkat: ticketData.perangkat || "-",
            keluhan: ticketData.keluhan || "-",
            status: ticketData.status || "Tiket Baru",
            prioritas: ticketData.prioritas || "Sedang",
            teknisiId: ticketData.teknisiId || "",
            teknisiNama: ticketData.teknisiNama || "",
            teknisi: ticketData.teknisiNama || ticketData.teknisi || "",
            teknisiEmail: ticketData.teknisiEmail || "",
            tanggal: ticketData.tanggal || new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }),
            estimasiBiaya: ticketData.estimasiBiaya || "Belum ada estimasi",
            biaya: ticketData.biaya || ticketData.estimasiBiaya || "Belum ada estimasi",
            catatanDiagnosis: ticketData.catatanDiagnosis || ""
        };
        const result = __serviqoRequest("POST", "/api/sync/tiketTambahan", { value: [newTicket] });
        if (!result.ok) throw new Error(result.message);
        DATA_SERVIQO.tiket.unshift(newTicket);
        const tambahan = this.getJSON("tiketTambahan", []);
        tambahan.unshift(newTicket);
        __serviqoSeeding = true;
        __serviqoOriginalSetItem("tiketTambahan", JSON.stringify(tambahan));
        __serviqoSeeding = false;
        return newTicket;
    },
    updateTicket(ticketId, changes) {
        const updates = this.getJSON("tiketUpdates", {});
        updates[ticketId] = { ...(updates[ticketId] || {}), ...changes };
        // localStorage.setItem sudah diteruskan ke database oleh connector di atas.
        const ok = localStorage.setItem("tiketUpdates", JSON.stringify(updates));
        if (ok === false) throw new Error(this.getLastSyncError() || "Perubahan tiket gagal tersimpan ke database.");
        const ticket = DATA_SERVIQO.tiket.find(t => this.normalizeTicketId(t.id) === this.normalizeTicketId(ticketId));
        if (ticket) Object.assign(ticket, changes);
    },
    getAllPartRequests() {
        const tambahan = this.getJSON("sukuCadangTambahan", []);
        const map = new Map();
        [...tambahan, ...DATA_SERVIQO.sukuCadang].forEach(item => {
            if (item && item.id && !map.has(item.id)) map.set(item.id, item);
        });
        return Array.from(map.values());
    },
    addPartRequest(reqData) {
        if (!reqData || !reqData.idTiket || !reqData.komponen) {
            throw new Error("Nomor tiket dan nama komponen wajib diisi untuk pengajuan suku cadang.");
        }
        const session = __serviqoSession() || {};
        const newReq = {
            id: `REQ-${Date.now()}`,
            idTiket: reqData.idTiket,
            perangkat: reqData.perangkat || "-",
            teknisi: reqData.teknisi || session.nama || "",
            teknisiEmail: String(reqData.teknisiEmail || session.accountEmail || session.email || "").toLowerCase(),
            komponen: reqData.komponen,
            jumlah: Number(reqData.jumlah) || 1,
            harga: reqData.harga || "",
            status: "Menunggu Persetujuan",
            tanggal: new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
        };
        const result = __serviqoRequest("POST", "/api/sync/sukuCadangTambahan", { value: [newReq] });
        if (!result.ok) throw new Error(result.message);
        DATA_SERVIQO.sukuCadang.unshift(newReq);
        return newReq;
    },
    getAllStockParts() {
        return DATA_SERVIQO.stokSukuCadang.map(item => ({ ...item }));
    },
    updateStockPart(kode, stok) {
        const item = DATA_SERVIQO.stokSukuCadang.find(p => p.kode === kode);
        if (item) item.stok = Number(stok) || 0;
        const result = __serviqoRequest("POST", "/api/sync/stokSukuCadangUpdates", { value: { [kode]: Number(stok) || 0 } });
        if (!result.ok) throw new Error(result.message);
        return true;
    },
    addStockPart(part) {
        const result = __serviqoRequest("POST", "/api/sync/stokSukuCadangTambahan", { value: [part] });
        if (!result.ok) throw new Error(result.message);
        if (!DATA_SERVIQO.stokSukuCadang.some(p => p.kode === part.kode)) DATA_SERVIQO.stokSukuCadang.push(part);
        return true;
    },
    updateServiceCenterInfo(info) {
        DATA_SERVIQO.serviceCenterInfo = { ...info };
        const result = __serviqoRequest("POST", "/api/sync/serviceCenterInfo", { value: info });
        if (!result.ok) throw new Error(result.message);
        return true;
    },
    uploadFile(file) {
        if (!file) return null;
        try {
            const xhr = new XMLHttpRequest();
            xhr.open("POST", SERVIQO_API_BASE + "/api/upload", false);
            xhr.setRequestHeader("Content-Type", file.type || "image/jpeg");
            xhr.setRequestHeader("X-File-Name", encodeURIComponent(file.name || "gambar.jpg"));
            const session = __serviqoSession();
            if (session && session.token) xhr.setRequestHeader("Authorization", "Bearer " + session.token);
            xhr.send(file);
            const data = JSON.parse(xhr.responseText || "{}");
            if (xhr.status < 200 || xhr.status >= 300) throw new Error(data.message || "Upload gambar gagal.");
            return data.path;
        } catch (e) { throw new Error(e.message || "Upload gambar gagal. Pastikan backend dan Laragon menyala."); }
    }
};

// Lonceng pada semua halaman memakai tabel notifikasi dari database.
// Markup dan class yang sudah ada dipertahankan.
function __serviqoRenderDatabaseNotifications() {
    const list = document.getElementById("notifList");
    if (!list) return;
    const escapeHtml = value => String(value == null ? "" : value)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    const notifications = (DATA_SERVIQO.notifikasi || []).slice(0, 20);
    const unreadCount = (DATA_SERVIQO.notifikasi || []).filter(n => !n.isRead).length;
    const header = list.parentElement && list.parentElement.querySelector(".notif-header");
    if (header) header.textContent = unreadCount ? `Notifikasi Baru (${unreadCount})` : "Notifikasi";
    if (!notifications.length) {
        list.innerHTML = '<div class="notif-item">Belum ada notifikasi baru.</div>';
        return;
    }
    list.innerHTML = notifications.map(n => {
        const ticket = n.tiketId ? ` data-ticket="${escapeHtml(n.tiketId)}"` : "";
        const unread = n.isRead ? "" : " <strong>(baru)</strong>";
        return `<div class="notif-item" data-notification-id="${escapeHtml(n.id)}"${ticket}><strong>${escapeHtml(n.judul)}:</strong> ${escapeHtml(n.pesan)}${unread}</div>`;
    }).join("");
    list.querySelectorAll("[data-notification-id]").forEach(item => {
        item.addEventListener("click", () => {
            const id = Number(item.getAttribute("data-notification-id"));
            try { ServiQoDB.markNotificationsRead([id]); } catch (e) { console.warn(e.message); }
            const ticketId = item.getAttribute("data-ticket");
            if (!ticketId) { __serviqoRenderDatabaseNotifications(); return; }
            try { localStorage.setItem("selectedTicketId", ticketId); } catch (e) {}
            const path = window.location.pathname;
            if (path.includes("/admin/")) window.location.href = `tiket_detail.html?id=${encodeURIComponent(ticketId)}`;
            else if (path.includes("/customer/")) window.location.href = `detail_tiket.html?id=${encodeURIComponent(ticketId)}`;
            else if (path.includes("/teknisi/")) {
                const text = item.textContent.toLowerCase();
                if (text.includes("pengadaan") || text.includes("suku cadang")) window.location.href = "pengadaan_suku_cadang.html";
                else if (text.includes("quality control") || text.includes("qc")) window.location.href = `detail_qc.html?id=${encodeURIComponent(ticketId)}`;
                else window.location.href = `detail_tiket_diagnosis.html?id=${encodeURIComponent(ticketId)}`;
            }
        });
    });
}
document.addEventListener("DOMContentLoaded", () => {
    // Beri kesempatan script halaman selesai, lalu ganti isi lonceng dengan data DB.
    setTimeout(__serviqoRenderDatabaseNotifications, 0);
});
