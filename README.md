# IBMS — Integrated Business Management System

Next.js 15 (App Router) + Supabase. Logika bisnis ada di database (`supabase/`, Fase 1); aplikasi web ini hanya
login, menampilkan data, dan memanggil RPC. Baca `docs/ARSITEKTUR.md` dulu.

## Isi saat ini (Fase 2–4)

| Bagian | Berkas |
|---|---|
| Setup, sesi Supabase | `middleware.ts`, `lib/supabase/{env,client,server}.ts`, `.env.example` |
| Login / keluar | `app/login/*`, `app/auth/signout/route.ts` |
| Layout, sidebar, akun belum aktif | `app/(app)/layout.tsx`, `components/Nav.tsx` |
| Dashboard | `app/(app)/dashboard/page.tsx` (view `v_dashboard`, `v_finance_summary`) |
| Stock | `app/(app)/stock/*` (view `v_stock`; RPC `upsert_product`, `add_stock`, `offline_sale`) |
| Parser angka & format WIB/Rupiah | `lib/parse.ts`, `lib/format.ts` (diuji di `tests/`) |

Menu Orderan Masuk, Olah Data, Pesanan Bermasalah, Finance, Calendar tampil **nonaktif** sampai fasenya dibangun.

## Menjalankan di komputer Anda

1. Jalankan migrasi database di Supabase (lihat `docs/ARSITEKTUR.md`) dan buat akun pertama (otomatis owner).
2. `cp .env.example .env.local`, isi URL dan **anon key** dari Supabase → Project Settings → API. Jangan pakai service_role.
3. `npm install`
4. `npm run typecheck` dan `npm test` (uji logika murni, Node ≥ 22.6)
5. `npm run dev` lalu buka http://localhost:3000, atau `npm run build` untuk build produksi.

## Status pengujian (jujur)

Dilakukan di lingkungan tanpa paket npm, jadi **`next build` dan koneksi ke Supabase sungguhan belum pernah dijalankan**.

Sudah diuji:
- `lib/parse.ts`, `lib/format.ts`: 8 uji unit lulus (`npm test`). Satu bug ditemukan dan diperbaiki: `100,555` sempat terbaca 100555.
- Seluruh `.ts/.tsx` lolos pengecekan sintaks; file non-JSX (lib, middleware, server actions, route) lolos `tsc --strict` dengan deklarasi tiruan untuk `next` dan `@supabase/ssr`.
- Server component (Dashboard, Stock, layout, login) dirender dengan Supabase palsu: angka, format Rupiah/WIB, daftar stok menipis, guard akun belum aktif, redirect tanpa login.
- UI Stock dijalankan di Chromium dengan aksi tiruan (21 pemeriksaan lulus): cari, dialog, validasi, penolakan jual melebihi stok, produk baru, edit, riwayat, Esc. Dua cacat UX ditemukan dan diperbaiki (pesan sukses lama tidak terhapus; isian terhapus setelah validasi gagal).

Belum teruji (butuh `npm install` + proyek Supabase Anda):
- `next build` (tipe `next` asli, tipe React/JSX, tipe hasil query Supabase).
- Login sungguhan, cookie sesi, middleware di runtime Next.
- Pemanggilan RPC dan Realtime ke database sungguhan, pada sisi aplikasi. Fungsi database-nya sendiri sudah teruji di Fase 1.

Jika `npm run build` menampilkan galat, kirimkan keluarannya apa adanya; kemungkinan besar perbaikannya kecil (tipe).
