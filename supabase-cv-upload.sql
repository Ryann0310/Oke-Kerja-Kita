-- =====================================================================
--  KerjaKita — SQL TAMBAHAN: simpan file CV (PDF) di database
--  Jalankan SEKALI di Supabase > SQL Editor, SETELAH supabase-schema.sql.
--  Aman dijalankan berulang kali. Data yang sudah ada tidak dihapus.
-- =====================================================================

-- 1) Kolom untuk menyimpan file PDF
ALTER TABLE cvs ADD COLUMN IF NOT EXISTS file_name VARCHAR(255);
ALTER TABLE cvs ADD COLUMN IF NOT EXISTS file_size INTEGER;
ALTER TABLE cvs ADD COLUMN IF NOT EXISTS file_type VARCHAR(100);
ALTER TABLE cvs ADD COLUMN IF NOT EXISTS file_data BYTEA;

-- 2) Aturan lama mewajibkan CV PDF memakai file_url. Ganti agar file_data juga boleh.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.cvs'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%file_url%'
  LOOP
    EXECUTE format('ALTER TABLE public.cvs DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE cvs DROP CONSTRAINT IF EXISTS cvs_content_check;
ALTER TABLE cvs ADD CONSTRAINT cvs_content_check CHECK (
  (cv_type = 'pdf'  AND (file_url IS NOT NULL OR file_data IS NOT NULL))
  OR (cv_type = 'form' AND form_data IS NOT NULL)
);

-- 3) Pastikan 1 pelamar hanya punya 1 CV utama (dipakai untuk "ganti CV")
CREATE UNIQUE INDEX IF NOT EXISTS cvs_one_primary_idx ON cvs(user_id) WHERE is_primary;

-- Cek hasil: daftar kolom tabel cvs
SELECT column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'cvs' ORDER BY ordinal_position;
