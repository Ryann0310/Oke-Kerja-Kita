import { query } from "./db";

export const MAX_CV_SIZE = 4 * 1024 * 1024; // batas request Vercel ±4,5 MB

export class CvError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// CV utama pelamar (1 pelamar = 1 CV).
export async function getPrimaryCv(userId) {
  const result = await query(
    "SELECT id, file_name, file_size, created_at FROM cvs WHERE user_id = $1 AND is_primary AND file_data IS NOT NULL LIMIT 1",
    [userId],
  );
  return result.rows[0] || null;
}

// Simpan/ganti CV utama pelamar dari file PDF.
export async function saveCv(userId, file) {
  if (!file || typeof file === "string" || !file.size) throw new CvError("Pilih file PDF terlebih dahulu.");
  if (file.size > MAX_CV_SIZE) throw new CvError("Ukuran CV maksimal 4 MB.", 413);
  const data = Buffer.from(await file.arrayBuffer());
  if (data.subarray(0, 5).toString("latin1") !== "%PDF-") throw new CvError("File harus berformat PDF.");
  const name = String(file.name || "").replace(/[\\/\u0000-\u001f]/g, "").trim().slice(0, 150) || "cv.pdf";
  const result = await query(
    `INSERT INTO cvs (user_id, cv_type, title, file_name, file_size, file_type, file_data, is_primary)
     VALUES ($1, 'pdf', $2, $3, $4, 'application/pdf', $5, TRUE)
     ON CONFLICT (user_id) WHERE is_primary DO UPDATE SET
       cv_type = 'pdf', title = EXCLUDED.title, file_name = EXCLUDED.file_name, file_size = EXCLUDED.file_size,
       file_type = EXCLUDED.file_type, file_data = EXCLUDED.file_data, file_url = NULL, form_data = NULL, created_at = NOW()
     RETURNING id, file_name, file_size, created_at`,
    [userId, name, name, data.length, data],
  );
  return result.rows[0];
}

// Kirim isi PDF ke browser agar tampil langsung (pratinjau).
export async function cvResponse(cvId) {
  const result = await query("SELECT file_name, file_data FROM cvs WHERE id = $1 AND file_data IS NOT NULL", [cvId]);
  const row = result.rows[0];
  if (!row) return new Response(JSON.stringify({ message: "CV belum diunggah." }), { status: 404, headers: { "Content-Type": "application/json" } });
  return new Response(new Uint8Array(row.file_data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.file_name || "cv.pdf")}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
