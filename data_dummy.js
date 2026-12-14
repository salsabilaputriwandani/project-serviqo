// Pusat Data Dummy ServiQo (Sinkron 100% dengan Halaman Admin)
const DATA_SERVIQO = {
    // 1. Daftar Akun untuk Login
    users: [
        // Admin
        { email: "admin@gmail.com", password: "admin123", nama: "Admin", role: "admin", status: "Aktif" },

        // Customer (3 orang)
        { email: "andi@gmail.com", password: "andi123", nama: "Andi", role: "customer", hp: "081234567890", status: "Aktif" },
        { email: "siti@gmail.com", password: "siti123", nama: "Siti", role: "customer", hp: "085612345678", status: "Aktif" },
        { email: "budi@gmail.com", password: "budi123", nama: "Budi", role: "customer", hp: "087898765432", status: "Aktif" },

        // Teknisi (4 orang)
        { email: "raka@gmail.com", password: "raka123", nama: "Raka", role: "teknisi", spesialisasi: "Laptop", status: "Aktif" },
        { email: "dimas@gmail.com", password: "dimas123", nama: "Dimas", role: "teknisi", spesialisasi: "Laptop", status: "Aktif" },
        { email: "rizky@gmail.com", password: "rizky123", nama: "Rizky", role: "teknisi", spesialisasi: "Laptop", status: "Aktif" },
        { email: "rehan@gmail.com", password: "rehan123", nama: "Rehan", role: "teknisi", spesialisasi: "Laptop", status: "Tidak Aktif" }
    ],

    // 2. Daftar Tiket Servis (Sesuai Manajemen Tiket Admin)
    tiket: [
        {
            id: "#1023",
            tanggal: "1 Okt 2026",
            perangkat: "MacBook",
            keluhan: "Layar berkedip",
            status: "Dalam perbaikan",
            prioritas: "Tinggi",
            customerEmail: "andi@gmail.com",
            customerNama: "Andi",
            teknisiEmail: "rizky@gmail.com",
            teknisiNama: "Rizky"
        },
        {
            id: "#1025",
            tanggal: "20 Sept 2026",
            perangkat: "Laptop Asus",
            keluhan: "Overheat",
            status: "Menunggu persetujuan",
            prioritas: "Tinggi",
            customerEmail: "andi@gmail.com",
            customerNama: "Andi",
            teknisiEmail: "raka@gmail.com",
            teknisiNama: "Raka"
        },
        {
            id: "#1026",
            tanggal: "15 Sept 2026",
            perangkat: "Laptop Lenovo",
            keluhan: "Baterai rusak",
            status: "Menunggu konfirmasi",
            prioritas: "Sedang",
            customerEmail: "budi@gmail.com",
            customerNama: "Budi",
            teknisiEmail: "dimas@gmail.com",
            teknisiNama: "Dimas"
        },
        {
            id: "#1027",
            tanggal: "10 Sept 2026",
            perangkat: "Laptop HP",
            keluhan: "Keyboard tidak berfungsi",
            status: "Menunggu suku cadang",
            prioritas: "Sedang",
            customerEmail: "siti@gmail.com",
            customerNama: "Siti",
            teknisiEmail: "rizky@gmail.com",
            teknisiNama: "Rizky"
        },
        {
            id: "#1028",
            tanggal: "5 Sept 2026",
            perangkat: "Laptop ACER",
            keluhan: "Ganti RAM 8 GB",
            status: "Diagnosis",
            prioritas: "Tinggi",
            customerEmail: "budi@gmail.com",
            customerNama: "Budi",
            teknisiEmail: "rizky@gmail.com",
            teknisiNama: "Rizky"
        },
        {
            id: "#1029",
            tanggal: "2 Sept 2026",
            perangkat: "MacBook Air",
            keluhan: "Tidak bisa di-charge",
            status: "Menunggu persetujuan",
            prioritas: "Tinggi",
            customerEmail: "andi@gmail.com",
            customerNama: "Andi",
            teknisiEmail: "raka@gmail.com",
            teknisiNama: "Raka"
        }
    ],

    // 3. Daftar Permintaan Suku Cadang (Sesuai Halaman Suku Cadang Admin)
    sukuCadang: [
        { idTiket: "#1027", perangkat: "MacBook", komponen: "LCD", jumlah: 1, teknisi: "Rizky", teknisiEmail: "rizky@gmail.com", tanggal: "1 Okt 2026", status: "Dalam perbaikan" },
        { idTiket: "#1026", perangkat: "Laptop ASUS", komponen: "Cooling Fan", jumlah: 1, teknisi: "Raka", teknisiEmail: "raka@gmail.com", tanggal: "20 Sept 2026", status: "Menunggu persetujuan" },
        { idTiket: "#1025", perangkat: "Laptop ACER", komponen: "Baterai", jumlah: 1, teknisi: "Dimas", teknisiEmail: "dimas@gmail.com", tanggal: "5 Sept 2026", status: "Diagnosis" },
        { idTiket: "#1024", perangkat: "Laptop HP", komponen: "LCD", jumlah: 1, teknisi: "Rizky", teknisiEmail: "rizky@gmail.com", tanggal: "28 Agu 2026", status: "Menunggu persetujuan" },
        { idTiket: "#1023", perangkat: "Laptop Lenovo", komponen: "Keyboard", jumlah: 1, teknisi: "Raka", teknisiEmail: "raka@gmail.com", tanggal: "28 Agu 2026", status: "Diagnosis" }
    ],

    // 4. Daftar Layanan Servis (Sesuai Manajemen Layanan Admin)
    layanan: [
        { nama: "Ganti LCD", kategori: "Laptop", harga: "Rp 800.000", status: "Aktif" },
        { nama: "Install Ulang OS", kategori: "Laptop", harga: "Rp 150.000", status: "Aktif" },
        { nama: "Ganti Baterai", kategori: "Laptop", harga: "Rp 500.000", status: "Aktif" },
        { nama: "Pembersihan & Ganti Pasta", kategori: "Laptop", harga: "Rp 200.000", status: "Aktif" },
        { nama: "Upgrade RAM 8GB", kategori: "Laptop", harga: "Rp 450.000", status: "Aktif" }
    ]
};