# Integrated Business Management System — Arsitektur & Status

## Status jujur (per 6 Des 2026)

| Fase | Isi | Status |
|---|---|---|
| 1 | Arsitektur + desain database | **Selesai & teruji** (lihat di bawah) |
| 2 | Setup project Next.js + Supabase (klien, middleware sesi) | **Kode selesai; `next build` belum pernah dijalankan** |
| 3 | Login, layout + sidebar, guard akun aktif, Dashboard | **Kode selesai; `next build` belum pernah dijalankan** |
| 4 | Menu Stock (daftar, produk, tambah stok, jual offline, riwayat, realtime) | **Kode selesai; `next build` belum pernah dijalankan** |
| 5–12 | Orderan Masuk, Olah Data, Pesanan Bermasalah, Finance, Calendar, deploy | **Belum dikerjakan** (menu tampil nonaktif di sidebar) |

Belum ada yang online. Frontend Fase 2–4 sudah ditulis tetapi **belum pernah dibangun dengan `next build` maupun dihubungkan ke Supabase sungguhan** (lihat `README.md`, bagian "Status pengujian"). Yang sudah teruji penuh adalah **seluruh logika bisnis di database** (PostgreSQL 16 lokal, 16 kelompok skenario, semua lulus, termasuk 50 order acak untuk pembulatan dan 20 sesi paralel untuk stok).

## Arsitektur

- **Supabase (PostgreSQL)** memegang semua aturan bisnis sebagai fungsi RPC atomik. Frontend Next.js (Vercel) nantinya hanya: parse Excel (SheetJS) → kirim baris sebagai string → panggil RPC → tampilkan.
- Kenapa logika di database, bukan di frontend: setiap proses (bayar, retur, stok) berjalan dalam **satu transaksi** → berhasil semua atau batal semua; idempotensi dijaga oleh unique constraint, bukan oleh disiplin UI.
- Tabel transaksi **tidak bisa ditulis langsung** oleh klien (tanpa policy INSERT/UPDATE/DELETE); hanya lewat fungsi. Histori tidak bisa dihapus (trigger), finance/inventory/audit immutable.
- Pengguna pertama otomatis `owner`; pengguna berikutnya nonaktif sampai diaktifkan. Matikan "Allow new users to sign up" di Supabase Auth.

## Alur data (satu identitas transaksi: `orders.id`)

```
stage_upload(RESI) + stage_upload(SHIPPED) → match_orders → process_shipped   → Olah Data (v_summary_olah_data)
                                                          → process_cancelled → Pesanan Bermasalah
Olah Data → stage_upload(PAYMENT) → process_payment → Finance (+ alokasi multi-SKU, status PAID)
Olah Data → stage_upload(RETURN)  → process_returns → Pesanan Bermasalah
Pesanan Bermasalah → resolve_returned (stok +QTY, sekali) | resolve_compensation (Finance, "Penggantian Barang Hilang")
Stock: upsert_product, add_stock, offline_sale     Calendar: calendar_month(tahun, bulan)
```

Status dipisah: `orders.order_status`, `shipments.shipment_status`, `orders.payment_status`, `returns.return_status`, `order_items.inventory_status`.

## Aturan yang sudah terbukti di uji

- Alokasi pendapatan multi-SKU proporsional COGS; contoh ORD001 → 60.000 / 90.000, profit 20.000 / 30.000; total selalu sama persis (largest remainder, 100 → 34/33/33).
- Persen profit = profit ÷ COGS; keseluruhan = total profit ÷ total COGS (bukan rata-rata).
- Snapshot COGS di `order_items`; ubah COGS master tidak mengubah transaksi lama.
- Resi beda ≠ batal (masuk `review_items`). Leading zero Order ID/Resi terjaga. Duplikat dibuang dan dilaporkan.
- Pembayaran ganda, retur ganda, stok retur ganda dicegah. Stok tidak bisa negatif (terbukti di 20 sesi paralel: 10 berhasil, stok akhir 0).

## Keputusan yang perlu Anda konfirmasi

Spesifikasi tidak eksplisit di beberapa titik; saya memilih default berikut. Bilang jika salah, mudah diubah:

1. **Pesanan terkirim mengurangi stok** (dikonfirmasi). Jika stok tidak cukup, order masuk daftar pengecekan.
2. **Retur atas order yang sudah dibayar** (dikonfirmasi) masuk Pesanan Bermasalah dengan status "Sudah Dikirim, Sudah Dibayar, Retur". Baris Finance yang sudah ada tidak diubah otomatis; "Sudah Dikembalikan" tetap menambah stok.
3. **Penggantian Dana**: profit = dana penggantian − COGS; stok tidak kembali (barang hilang).
4. Nominal pembayaran/penggantian harus **rupiah bulat**; baris desimal ditolak sebagai error.
5. Pesanan batal sebelum kirim masuk Pesanan Bermasalah (status "Dibatalkan Sebelum Dikirim"). Karena tidak punya SKU, "Sudah Dikembalikan"/"Penggantian Dana" ditolak untuknya; aksi **Tutup** (`resolve_dismiss`) dipakai untuk menyelesaikannya tanpa efek stok/keuangan.
6. Tanggal tanpa zona waktu dianggap Asia/Jakarta. Kalender "Barang Dikembalikan" memakai tanggal konfirmasi stok kembali; "Dibatalkan" memakai tanggal proses (file resi tidak punya tanggal).

## Menjalankan migrasi di Supabase

1. Buat project di supabase.com.
2. SQL Editor → jalankan berurutan: `migrations/0001_schema.sql`, `0002_functions.sql`, `0003_views_rls.sql`.
3. Authentication → matikan sign-up publik, buat akun pertama Anda (otomatis owner).
4. Uji lokal kapan saja: `PGHOST=... PGUSER=... ./tests/run_tests.sh` (butuh PostgreSQL kosong; skrip membuat database `ibms_test`).

## Batasan yang saya temui

- Instal paket npm diblokir di lingkungan ini, jadi saya belum bisa membuat/menguji project Next.js di sini. Kode frontend bisa saya tulis, tetapi tidak akan teruji sebelum jaringan paket diizinkan (Settings → izinkan package install, lalu chat baru) atau dijalankan di komputer Anda.
- Deploy ke Vercel/Supabase butuh akun dan kredensial Anda; saya tidak akan mengklaim online sebelum Anda menjalankannya dan terverifikasi.
