// =========================================================================
// SERVIQO CENTRAL DATABASE & DUMMY DATA (TERINTEGRASI KE LOCALSTORAGE)
// =========================================================================

const DATA_SERVIQO = {
    // 1. DATA AKUN UTAMA (1 ADMIN, 1 TEKNISI, 1 CUSTOMER)
    users: [
        {
            id: "ADM001",
            nama: "Salsabila Putri Wandani",
            username: "bila",
            email: "wandanisalsabilaputri@gmail.com",
            hp: "08182802940",
            password: "bila123",
            role: "admin"
        },
        {
            id: "TEC001",
            nama: "Nur Aini",
            username: "aini",
            email: "ifynuraini@gmail.com",
            hp: "087733313098",
            password: "aini123",
            role: "teknisi",
            spesialisasi: "Laptop",
            status: "Aktif",
            tugasAktif: 2,
            maksTugas: 10,
            selesai: 1
        },
        {
            id: "CUST001",
            nama: "Elisya Dwi Agustin",
            username: "elisya",
            email: "elisya359@gmail.com",
            hp: "08816716281",
            password: "elisya123",
            role: "customer",
            alamat: "Surakarta"
        }
    ],

    // 2. DATA TIKET SERVIS (TERHUBUNG ANTARA ELISYA, AINI, DAN ADMIN BILA)
    tiket: [
        {
            id: "#1027",
            customerId: "CUST001",
            customerNama: "Elisya Dwi Agustin",
            pelanggan: "Elisya Dwi Agustin",
            customerUsername: "elisya",
            customerEmail: "elisya359@gmail.com",
            customerTelepon: "08816716281",
            perangkat: "MacBook Air M1",
            keluhan: "Layar berkedip",
            status: "Dalam Perbaikan",
            teknisiId: "TEC001",
            teknisiNama: "Nur Aini",
            teknisi: "Nur Aini",
            teknisiUsername: "aini",
            teknisiEmail: "ifynuraini@gmail.com",
            tanggal: "1 Okt 2026",
            estimasiBiaya: "Rp 1.250.000",
            biaya: "Rp 1.250.000",
            catatanDiagnosis: "Kabel fleksibel LCD longgar dan konektor perlu penggantian."
        },
        {
            id: "#1028",
            customerId: "CUST001",
            customerNama: "Elisya Dwi Agustin",
            pelanggan: "Elisya Dwi Agustin",
            customerUsername: "elisya",
            customerEmail: "elisya359@gmail.com",
            customerTelepon: "08816716281",
            perangkat: "Laptop ASUS VivoBook",
            keluhan: "Beberapa tombol keyboard tidak berfungsi",
            status: "Diagnosis",
            teknisiId: "TEC001",
            teknisiNama: "Nur Aini",
            teknisi: "Nur Aini",
            teknisiUsername: "aini",
            teknisiEmail: "ifynuraini@gmail.com",
            tanggal: "3 Okt 2026",
            estimasiBiaya: "Rp 450.000",
            biaya: "Rp 450.000",
            catatanDiagnosis: "Jalur matrix keyboard mengalami korosi, disarankan ganti keyboard baru."
        },
        {
            id: "#1026",
            customerId: "CUST001",
            customerNama: "Elisya Dwi Agustin",
            pelanggan: "Elisya Dwi Agustin",
            customerUsername: "elisya",
            customerEmail: "elisya359@gmail.com",
            customerTelepon: "08816716281",
            perangkat: "Lenovo ThinkPad",
            keluhan: "Baterai cepat habis dan overheat",
            status: "Selesai",
            teknisiId: "TEC001",
            teknisiNama: "Nur Aini",
            teknisi: "Nur Aini",
            teknisiUsername: "aini",
            teknisiEmail: "ifynuraini@gmail.com",
            tanggal: "25 Sept 2026",
            tglSelesai: "25 Sept 2026",
            tglSelesaiSingkat: "25 Sept 2026",
            estimasiBiaya: "Rp 650.000",
            biaya: "Rp 650.000",
            tindakanPerbaikan: "Pembersihan kipas, penggantian thermal paste, dan baterai baru selesai diuji.",
            catatanDiagnosis: "Pembersihan kipas, penggantian thermal paste, dan baterai baru selesai diuji."
        }
    ],

    // 3. DATA PENGAJUAN SUKU CADANG TEKNISI (AINI -> ADMIN BILA)
    sukuCadang: [
        {
            id: "REQ-001",
            idTiket: "#1027",
            perangkat: "MacBook Air M1",
            teknisi: "Nur Aini",
            teknisiEmail: "ifynuraini@gmail.com",
            komponen: "Kabel Fleksibel LCD MacBook",
            jumlah: 1,
            harga: "Rp 350.000",
            status: "Disetujui",
            tanggal: "2 Okt 2026"
        },
        {
            id: "REQ-002",
            idTiket: "#1028",
            perangkat: "Laptop ASUS VivoBook",
            teknisi: "Nur Aini",
            teknisiEmail: "ifynuraini@gmail.com",
            komponen: "Keyboard Laptop ASUS",
            jumlah: 1,
            harga: "Rp 300.000",
            status: "Menunggu Persetujuan",
            tanggal: "3 Okt 2026"
        }
    ],

    // 4. DATA STOK GUDANG SUKU CADANG
    stokSukuCadang: [
        { kode: "SC-001", nama: "Keyboard Laptop ASUS", kategori: "Keyboard", stok: 10, harga: "Rp 300.000" },
        { kode: "SC-002", nama: "Layar LCD Lenovo ThinkPad", kategori: "Layar", stok: 12, harga: "Rp 950.000" },
        { kode: "SC-003", nama: "Baterai MacBook Air M1", kategori: "Baterai", stok: 5, harga: "Rp 850.000" },
        { kode: "SC-004", nama: "Engsel Layar Acer Aspire", kategori: "Engsel", stok: 8, harga: "Rp 200.000" },
        { kode: "SC-005", nama: "RAM SODIMM 8GB DDR4", kategori: "RAM", stok: 15, harga: "Rp 400.000" },
        { kode: "SC-006", nama: "SSD M.2 NVMe 512GB", kategori: "Penyimpanan", stok: 7, harga: "Rp 750.000" }
    ],

    // 5. DATA CHAT OMNICHANNEL (ELISYA <-> ADMIN BILA)
    chats: [
        {
            id: "CHAT-001",
            customerNama: "Elisya Dwi Agustin",
            customerEmail: "elisya359@gmail.com",
            customerTelepon: "08816716281",
            channel: "WhatsApp",
            pesanTerakhir: "Baik kak, saya setuju untuk perbaikan MacBook #1027.",
            waktu: "10.45",
            unread: 1,
            messages: [
                { sender: "customer", text: "Halo admin, bagaimana perkembangan servis MacBook saya (#1027)?", time: "10.30" },
                { sender: "admin", text: "Halo Kak Elisya! Teknisi Nur Aini sudah mengecek unitnya, estimasi biaya Rp 1.250.000. Apakah berkenan dilanjutkan?", time: "10.38" },
                { sender: "customer", text: "Baik kak, saya setuju untuk perbaikan MacBook #1027.", time: "10.45" }
            ]
        }
    ],

    // 6. INFORMASI SERVICE CENTER
    serviceCenterInfo: {
        nama: "USH Service Center",
        telepon: "08182802940",
        email: "wandanisalsabilaputri@gmail.com",
        alamat: "Jl. Pendidikan No.1, Surakarta",
        jamOperasional: "Senin-Sabtu, 08.00-17.00"
    }
};

// =========================================================================
// ENGINE INTEGRASI DATABASE TERPUSAT (ServiQoDB)
// =========================================================================
const ServiQoDB = {
    getJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    },

    setJSON(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    },

    normalizeTicketId(id) {
        return String(id || "").trim().toLowerCase().replace(/^#/, "");
    },

    // --- MANAJEMEN AKUN (REGISTER, LOGIN, PROFIL, LUPA PASSWORD) ---
    getAllUsers() {
        const regUsers = this.getJSON("serviqo_registered_users", []);
        const regUsersLegacy = this.getJSON("registeredUsers", []);
        const regCustomers = this.getJSON("registeredCustomers", []);
        const techExtra = this.getJSON("teknisiTambahan", []);

        const adminProfiles = this.getJSON("adminProfiles", {});
        const teknisiProfiles = this.getJSON("teknisiProfiles", {});
        const customerProfiles = this.getJSON("customerProfiles", {});
        const teknisiUpdates = this.getJSON("teknisiUpdates", {});
        const resetPasswords = this.getJSON("resetPasswords", {});

        const userMap = new Map();

        const rawList = [
            ...DATA_SERVIQO.users,
            ...regCustomers.filter(Boolean).map(c => ({ ...c, role: c.role || "customer" })),
            ...techExtra.filter(Boolean).map(t => ({ ...t, role: t.role || "teknisi" })),
            ...regUsersLegacy.filter(Boolean),
            ...regUsers.filter(Boolean)
        ];

        rawList.forEach(u => {
            const emailKey = (u.email || "").trim().toLowerCase();
            if (!emailKey) return;

            const existing = userMap.get(emailKey) || {};
            const role = String(u.role || existing.role || "customer").trim().toLowerCase();
            const merged = {
                ...existing,
                ...u,
                email: emailKey,
                role: role,
                password: u.password ? u.password : existing.password
            };

            const profStore = role === "admin"
                ? adminProfiles
                : (role === "teknisi" ? teknisiProfiles : customerProfiles);
            const prof = profStore[emailKey] || {};
            const techUpd = role === "teknisi" ? (teknisiUpdates[emailKey] || {}) : {};

            userMap.set(emailKey, {
                ...merged,
                ...techUpd,
                role: role,
                nama: prof.nama || techUpd.nama || merged.nama,
                username: (prof.username || merged.username || emailKey.split("@")[0]).trim(),
                hp: prof.hp || prof.telepon || techUpd.hp || merged.hp || merged.telepon || "",
                telepon: prof.telepon || prof.hp || techUpd.hp || merged.telepon || merged.hp || "",
                displayEmail: prof.displayEmail || u.email || emailKey,
                password: prof.password || resetPasswords[emailKey] || merged.password,
                alamat: prof.alamat || merged.alamat || "Surakarta",
                foto: prof.foto || merged.foto || ""
            });
        });

        return Array.from(userMap.values());
    },

    registerUser(payload) {
        const nama = (payload.nama || payload.username || "").trim();
        const username = (payload.username || nama.split(" ")[0] || "").trim().toLowerCase();
        const email = (payload.email || "").trim().toLowerCase();
        const hp = (payload.hp || payload.telepon || "").trim();
        const password = (payload.password || "").trim();
        const role = (payload.role || "customer").trim().toLowerCase();

        if (!username || !email || !hp || !password) {
            return { ok: false, message: "Semua kolom wajib diisi!" };
        }

        const allUsers = this.getAllUsers();
        const presetEmails = DATA_SERVIQO.users.map(u => u.email.toLowerCase());
        const presetUsernames = DATA_SERVIQO.users.map(u => u.username.toLowerCase());

        const duplicateUser = allUsers.find(u =>
            (u.email === email || u.username.toLowerCase() === username) &&
            !presetEmails.includes(u.email) &&
            !presetUsernames.includes(u.username.toLowerCase())
        );

        if (duplicateUser) {
            return { ok: false, message: "Username atau Email sudah terdaftar. Silakan gunakan yang lain atau langsung Login." };
        }

        const existingPreset = DATA_SERVIQO.users.find(u => u.email.toLowerCase() === email || u.username.toLowerCase() === username);
        const newUserObj = {
            id: existingPreset ? existingPreset.id : `${role.toUpperCase().slice(0, 4)}${Date.now().toString().slice(-3)}`,
            nama: nama || (existingPreset ? existingPreset.nama : username),
            username: username,
            email: existingPreset ? existingPreset.email.toLowerCase() : email,
            hp: hp,
            telepon: hp,
            password: password,
            role: existingPreset ? existingPreset.role : role,
            alamat: payload.alamat || "Surakarta"
        };

        // Simpan ke serviqo_registered_users
        const regUsers = this.getJSON("serviqo_registered_users", []).filter(u => u && u.email && u.email.toLowerCase() !== newUserObj.email);
        regUsers.push(newUserObj);
        this.setJSON("serviqo_registered_users", regUsers);

        // Sinkronkan juga ke registeredUsers agar terbaca halaman yang memakai key lama
        const regUsersLegacy = this.getJSON("registeredUsers", []).filter(u => u && u.email && u.email.toLowerCase() !== newUserObj.email);
        regUsersLegacy.push(newUserObj);
        this.setJSON("registeredUsers", regUsersLegacy);

        // Sinkronkan juga ke storage spesifik role agar terbaca di seluruh halaman lama & baru
        if (newUserObj.role === "customer") {
            const regCust = this.getJSON("registeredCustomers", []).filter(c => c && c.email && c.email.toLowerCase() !== newUserObj.email);
            regCust.push(newUserObj);
            this.setJSON("registeredCustomers", regCust);
        } else if (newUserObj.role === "teknisi" && !existingPreset) {
            const techExtra = this.getJSON("teknisiTambahan", []).filter(t => t && t.email && t.email.toLowerCase() !== newUserObj.email);
            techExtra.push({
                ...newUserObj,
                spesialisasi: "Laptop",
                status: "Aktif",
                tugasAktif: 0,
                maksTugas: 10,
                selesai: 0
            });
            this.setJSON("teknisiTambahan", techExtra);
        }

        return { ok: true, user: newUserObj, message: "Registrasi berhasil! Data akun telah tersimpan ke database." };
    },

    loginUser(identifier, password, expectedRole) {
        const key = (identifier || "").trim().toLowerCase();
        const pass = (password || "").trim();

        if (!key || !pass) {
            return { ok: false, message: "Username/Email dan Password wajib diisi!" };
        }

        const allUsers = this.getAllUsers();
        const matched = allUsers.find(u =>
            (u.username.toLowerCase() === key ||
             u.email.toLowerCase() === key ||
             (u.displayEmail && u.displayEmail.toLowerCase() === key)) &&
            u.password === pass &&
            (!expectedRole || u.role === expectedRole)
        );

        if (!matched) {
            return { ok: false, message: "Username/Email atau Password salah, atau akun tidak sesuai role ini!" };
        }

        if (matched.role === "teknisi" && String(matched.status || "Aktif").toLowerCase() === "tidak aktif") {
            return { ok: false, message: `Akun teknisi ${matched.nama} berstatus Tidak Aktif. Hubungi Admin.` };
        }

        const sessionData = {
            id: matched.id,
            nama: matched.nama,
            username: matched.username,
            email: matched.displayEmail || matched.email,
            displayEmail: matched.displayEmail || matched.email,
            accountEmail: matched.email,
            hp: matched.hp,
            telepon: matched.telepon || matched.hp,
            role: matched.role
        };

        this.setJSON("userLogin", sessionData);
        return { ok: true, user: sessionData };
    },

    resetPassword(identifier, newPassword) {
        const key = (identifier || "").trim().toLowerCase();
        const allUsers = this.getAllUsers();
        const targetUser = allUsers.find(u =>
            u.username.toLowerCase() === key ||
            u.email.toLowerCase() === key ||
            (u.displayEmail && u.displayEmail.toLowerCase() === key)
        );

        if (!targetUser) {
            return { ok: false, message: "Username atau Email tidak ditemukan di database." };
        }

        const profileKey = targetUser.role === "admin"
            ? "adminProfiles"
            : (targetUser.role === "teknisi" ? "teknisiProfiles" : "customerProfiles");

        const profiles = this.getJSON(profileKey, {});
        profiles[targetUser.email] = {
            ...(profiles[targetUser.email] || {}),
            password: newPassword
        };
        this.setJSON(profileKey, profiles);

        const resetPasswords = this.getJSON("resetPasswords", {});
        resetPasswords[targetUser.email] = newPassword;
        this.setJSON("resetPasswords", resetPasswords);

        return { ok: true, user: targetUser };
    },

    // --- MANAJEMEN TIKET SERVIS ---
    getAllTickets() {
        const tambahan = this.getJSON("tiketTambahan", []);
        const updates = this.getJSON("tiketUpdates", {});
        const map = new Map();

        const getUpdateForId = (id) => {
            if (!id) return {};
            const norm = this.normalizeTicketId(id);
            if (updates[id]) return updates[id];
            if (updates[norm]) return updates[norm];
            if (updates[`#${norm}`]) return updates[`#${norm}`];
            const foundKey = Object.keys(updates).find(k => this.normalizeTicketId(k) === norm);
            return foundKey ? (updates[foundKey] || {}) : {};
        };

        [...tambahan, ...DATA_SERVIQO.tiket].forEach(t => {
            if (!t || !t.id) return;
            const normId = this.normalizeTicketId(t.id);
            if (map.has(normId)) return;
            map.set(normId, { ...t, ...getUpdateForId(t.id) });
        });

        return Array.from(map.values());
    },

    addTicket(ticketData) {
        const all = this.getAllTickets();
        let maxNum = 1028;
        all.forEach(t => {
            const num = parseInt(String(t.id || "").replace(/[^\d]/g, ""), 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
        });

        const newId = ticketData.id || `#${maxNum + 1}`;
        const defaultTech = this.getAllUsers().find(u => u.role === "teknisi") || DATA_SERVIQO.users[1];

        const newTicket = {
            id: newId,
            customerId: ticketData.customerId || "CUST001",
            customerNama: ticketData.customerNama || ticketData.pelanggan || "Elisya Dwi Agustin",
            pelanggan: ticketData.customerNama || ticketData.pelanggan || "Elisya Dwi Agustin",
            customerUsername: ticketData.customerUsername || "elisya",
            customerEmail: (ticketData.customerEmail || "elisya359@gmail.com").toLowerCase(),
            customerTelepon: ticketData.customerTelepon || "08816716281",
            perangkat: ticketData.perangkat || "-",
            keluhan: ticketData.keluhan || "-",
            status: ticketData.status || "Tiket Baru",
            teknisiId: ticketData.teknisiId || defaultTech.id,
            teknisiNama: ticketData.teknisiNama || defaultTech.nama,
            teknisi: ticketData.teknisiNama || defaultTech.nama,
            teknisiEmail: ticketData.teknisiEmail || defaultTech.email,
            tanggal: ticketData.tanggal || new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }),
            estimasiBiaya: ticketData.estimasiBiaya || "Menunggu Diagnosis",
            biaya: ticketData.estimasiBiaya || "Menunggu Diagnosis",
            catatanDiagnosis: ticketData.catatanDiagnosis || "Menunggu pemeriksaan teknisi."
        };

        const tambahan = this.getJSON("tiketTambahan", []);
        tambahan.unshift(newTicket);
        this.setJSON("tiketTambahan", tambahan);
        return newTicket;
    },

    updateTicket(ticketId, changes) {
        const updates = this.getJSON("tiketUpdates", {});
        const norm = this.normalizeTicketId(ticketId);
        const existingKey = Object.keys(updates).find(k => this.normalizeTicketId(k) === norm) || ticketId;
        updates[existingKey] = {
            ...(updates[existingKey] || {}),
            ...changes
        };
        this.setJSON("tiketUpdates", updates);
    },

    // --- MANAJEMEN PENGAJUAN SUKU CADANG ---
    getAllPartRequests() {
        const tambahan = this.getJSON("sukuCadangTambahan", []);
        const updatesMain = this.getJSON("sukuCadangUpdates", {});
        const updatesAlt = this.getJSON("sukuCadangRequestUpdates", {});
        return [...tambahan, ...DATA_SERVIQO.sukuCadang].filter(Boolean).map(item => {
            const idTiket = item.idTiket || item.tiketId || "-";
            const komponen = item.komponen || item.namaKomponen || item.nama || "-";
            const teknisi = item.teknisi || item.teknisiNama || "-";
            const compositeKey = `${idTiket}_${komponen}_${teknisi}`;
            return {
                ...item,
                ...(updatesAlt[item.id] || {}),
                ...(updatesMain[compositeKey] || {}),
                ...(updatesMain[item.id] || {})
            };
        });
    },

    addPartRequest(reqData) {
        const tambahan = this.getJSON("sukuCadangTambahan", []);
        const newReq = {
            id: `REQ-${Date.now()}`,
            idTiket: reqData.idTiket || "#1027",
            perangkat: reqData.perangkat || "-",
            teknisi: reqData.teknisi || "Nur Aini",
            teknisiEmail: (reqData.teknisiEmail || "ifynuraini@gmail.com").toLowerCase(),
            komponen: reqData.komponen,
            jumlah: Number(reqData.jumlah) || 1,
            harga: reqData.harga || "Rp 250.000",
            status: "Menunggu Persetujuan",
            tanggal: new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
        };
        tambahan.unshift(newReq);
        this.setJSON("sukuCadangTambahan", tambahan);
        return newReq;
    }
};

// Sinkronisasi ringan serviqo_registered_users -> registeredUsers (tanpa menimpa data yang sudah ada)
(function syncLegacyRegisteredUsers() {
    try {
        const modern = ServiQoDB.getJSON("serviqo_registered_users", []);
        if (!Array.isArray(modern) || modern.length === 0) return;

        const legacy = ServiQoDB.getJSON("registeredUsers", []);
        const legacyList = Array.isArray(legacy) ? legacy : [];
        const legacyEmails = new Set(
            legacyList.filter(u => u && u.email).map(u => u.email.trim().toLowerCase())
        );

        let changed = false;
        modern.forEach(u => {
            if (!u || !u.email) return;
            const emailKey = u.email.trim().toLowerCase();
            if (!legacyEmails.has(emailKey)) {
                legacyList.push(u);
                legacyEmails.add(emailKey);
                changed = true;
            }
        });

        if (changed) {
            ServiQoDB.setJSON("registeredUsers", legacyList);
        }
    } catch (e) {
        // Abaikan jika penyimpanan browser tidak tersedia/penuh
    }
})();