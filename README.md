# Rapi

Aplikasi manajemen keuangan berbasis HTML, CSS, dan JavaScript. Login dan penyimpanan transaksi menggunakan Supabase; transaksi terhubung ke akun pengguna.

## Menyiapkan Supabase

1. Buat proyek di [Supabase](https://supabase.com/).
2. Buka **SQL Editor**, jalankan isi `supabase.sql` untuk membuat tabel dan kebijakan Row Level Security.
3. Dari pengaturan API proyek, salin Project URL dan `anon`/publishable key ke `supabaseUrl` dan `supabaseAnonKey` pada `config.js`.
4. Di pengaturan Authentication, aktifkan provider Email. Atur Site URL dan Redirect URLs agar mencakup domain tempat aplikasi di-host. Jika konfirmasi email aktif, pengguna harus mengonfirmasi alamatnya sebelum masuk.

`config.js` hanya berisi URL dan kunci publik anon yang memang digunakan di browser. Jangan pernah menaruh `service_role` key atau kredensial database di berkas frontend. Perlindungan data dilakukan oleh kebijakan RLS dalam `supabase.sql`.

## Hosting

Unggah `index.html`, `styles.css`, `app.js`, dan `config.js` ke layanan hosting statis. Autentikasi memerlukan origin HTTP/HTTPS, jadi jalankan dari hosting atau server lokal, bukan dengan membuka `index.html` langsung sebagai `file://`. Contohnya:

- **GitHub Pages:** unggah berkas ke repositori, lalu aktifkan Pages dari branch dan folder root.
- **Netlify:** seret folder proyek ke halaman deploy manual Netlify.
- **Cloudflare Pages:** hubungkan repositori dan pilih folder root sebagai direktori publik.

## Data dan keamanan

Setiap transaksi memiliki `user_id`. Kebijakan RLS membatasi baca, tambah, ubah, dan hapus ke pengguna yang sedang login. Setelah masuk, akun yang sama dapat mengakses transaksinya dari perangkat lain. Gunakan Ekspor CSV untuk membuat salinan data.