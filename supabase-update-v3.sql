-- =====================================================================
--  KerjaKita — SQL TAMBAHAN (v3): profil perusahaan, lowongan, lamaran, profil pelamar
--  Jalankan SEKALI di Supabase > SQL Editor > New query > paste > Run
--  Syarat: supabase-schema.sql dan supabase-cv-upload.sql sudah pernah dijalankan.
--  Aman dijalankan berulang kali. Tidak ada data yang dihapus.
-- =====================================================================

-- 1) Kolom "Bidang industri" untuk Profil Perusahaan (sebelumnya belum ada di tabel companies)
ALTER TABLE companies ADD COLUMN IF NOT EXISTS industry VARCHAR(100);

-- 2) Isi bidang industri untuk perusahaan data contoh (hanya jika masih kosong)
UPDATE companies SET industry = 'Teknologi Informasi'   WHERE name = 'Nusantara Tech'    AND industry IS NULL;
UPDATE companies SET industry = 'Desain & Kreatif'      WHERE name = 'Karya Digital Indo' AND industry IS NULL;
UPDATE companies SET industry = 'Keuangan & Teknologi'  WHERE name = 'Fintek Nusantara'  AND industry IS NULL;
UPDATE companies SET industry = 'Layanan Pelanggan'     WHERE name = 'Solusi Bersama'    AND industry IS NULL;

-- 3) Pastikan tabel profil pelamar ada (dipakai tombol "Simpan perubahan" di Profil Saya)
CREATE TABLE IF NOT EXISTS applicant_profiles (
  user_id    BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  phone      VARCHAR(30),
  address    TEXT,
  headline   VARCHAR(160),
  education  TEXT,
  skills     TEXT,
  about      TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE applicant_profiles ENABLE ROW LEVEL SECURITY;

-- Cek hasil: kolom industry harus muncul
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'companies' ORDER BY ordinal_position;
