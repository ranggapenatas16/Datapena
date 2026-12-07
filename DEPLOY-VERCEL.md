# Deploy IBMS ke Vercel

Berkas ini sudah berisi Fase 1 (database di folder `supabase/`) dan Fase 2–4 (aplikasi Next.js). Folder ini adalah
**root proyek**: `package.json` ada di level paling atas, sehingga Vercel langsung mengenalinya sebagai Next.js.

## A. Siapkan Supabase (sekali saja)
1. Buat proyek di https://supabase.com.
2. Buka **SQL Editor**, jalankan isi berkas ini **berurutan**:
   `supabase/migrations/0001_schema.sql` → `0002_functions.sql` → `0003_views_rls.sql`.
3. **Authentication → Providers → Email**: matikan "Allow new users to sign up" (pendaftaran publik dimatikan).
4. **Authentication → Users → Add user**: buat akun pertama (otomatis menjadi owner).
5. **Project Settings → API**: catat `Project URL` dan `anon public key`. Jangan pakai `service_role`.

## B. Unggah ke GitHub
1. Buat repository baru (boleh private) di GitHub.
2. Ekstrak zip ini, lalu unggah **isinya** (bukan folder pembungkus) ke repository: lewat
   "Add file → Upload files", atau `git init && git add . && git commit && git push`.
   Berkas `.env*` sudah masuk `.gitignore`, jangan diunggah.

## C. Deploy di Vercel
1. https://vercel.com → **Add New → Project** → impor repository tadi.
2. Framework Preset: **Next.js** (terdeteksi otomatis). Build/Install command biarkan default.
3. **Environment Variables** (wajib sebelum menekan Deploy):
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL Supabase
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon public key
4. Klik **Deploy**. Setelah selesai, buka URL `*.vercel.app` dan login dengan akun dari langkah A.4.

## D. Setelah online
- Supabase → Authentication → URL Configuration: isi **Site URL** dengan URL Vercel Anda.
- Realtime sudah diaktifkan otomatis oleh migrasi `0003_views_rls.sql`.

## Jika build gagal
Kirimkan log Vercel apa adanya. Build produksi (`next build`) belum pernah dijalankan oleh saya karena lingkungan
tanpa akses npm; kemungkinan galat hanya kecil (tipe).
