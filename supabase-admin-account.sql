-- =====================================================================
--  KerjaKita — AKUN ADMIN
--  Jalankan di Supabase > SQL Editor > New query > paste > Run
--  Aman dijalankan berulang kali: jika email sudah ada (mis. dari data seed),
--  kata sandinya diganti dan rolenya dipastikan "admin".
--
--  Login di website (halaman Masuk):
--      Email      : admin@kerjakita.test
--      Kata sandi : KerjaKita@Admin26
--
--  PENTING: kata sandi ini sudah terlihat di percakapan/file ini. Ganti dengan yang
--  hanya kamu tahu (lihat petunjuk "Ganti kata sandi" di bagian bawah file ini).
-- =====================================================================

INSERT INTO users (name, email, password_hash, role)
VALUES ('Administrator', 'admin@kerjakita.test', 'scrypt:006276c2c664bfa5b148961be4fcba80:dc1f1e7db426ad32f4827a6c261f9dcef32b2c96d5041f63b96c488f0b632970efec68f241950f0a59ce575249bf86da47aaa26b70c7f330f581a81233001bbd', 'admin')
ON CONFLICT (email) DO UPDATE
  SET password_hash = EXCLUDED.password_hash, role = 'admin', name = EXCLUDED.name;

-- Cek hasil: harus muncul 1 baris dengan role = admin
SELECT id, name, email, role FROM users WHERE email = 'admin@kerjakita.test';

-- ---------------------------------------------------------------------
-- (Opsional) Jadikan akun yang sudah ada sebagai admin, tanpa membuat akun baru:
--   UPDATE users SET role = 'admin' WHERE email = 'emailkamu@gmail.com';
--
-- (Opsional) Hapus akun contoh dari supabase-seed.sql sebelum website dipakai publik,
-- karena kata sandinya tertulis di file seed:
--   DELETE FROM users WHERE email IN ('pelamar@kerjakita.test', 'perusahaan@kerjakita.test');
--
-- Ganti kata sandi admin: di terminal proyek jalankan
--   node -e "const c=require('crypto');const p=process.argv[1];const s=c.randomBytes(16).toString('hex');console.log('scrypt:'+s+':'+c.scryptSync(p,s,64).toString('hex'))" "KataSandiBaruKamu"
-- lalu salin hasilnya ke:
--   UPDATE users SET password_hash = 'HASIL_DI_ATAS' WHERE email = 'admin@kerjakita.test';
-- ---------------------------------------------------------------------
