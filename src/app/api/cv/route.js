import { NextResponse } from "next/server";
import { query } from "../../../lib/db";
import { getCurrentUser } from "../../../lib/session";

// Batas aman: request di Vercel maksimal ±4,5 MB.
const MAX_SIZE = 4 * 1024 * 1024;

// Akun demo (id "demo-...") tidak ada di database, jadi tidak bisa menyimpan CV.
const isStoredUser = (user) => /^\d+$/.test(String(user.id));

async function getApplicant() {
  const user = await getCurrentUser();
  if (!user) return { error: NextResponse.json({ message: "Silakan masuk terlebih dahulu." }, { status: 401 }) };
  if (user.role !== "applicant") return { error: NextResponse.json({ message: "Hanya pelamar yang dapat mengelola CV." }, { status: 403 }) };
  return { user };
}

const toCv = (row) => ({ fileName: row.file_name, fileSize: Number(row.file_size), updatedAt: row.created_at });

export async function GET() {
  try {
    const { user, error } = await getApplicant();
    if (error) return error;
    if (!isStoredUser(user)) return NextResponse.json({ cv: null });

    const result = await query(
      "SELECT file_name, file_size, created_at FROM cvs WHERE user_id = $1 AND is_primary AND file_data IS NOT NULL LIMIT 1",
      [user.id],
    );
    return NextResponse.json({ cv: result.rows[0] ? toCv(result.rows[0]) : null });
  } catch (error) {
    console.error("CV lookup error:", error.message);
    return NextResponse.json({ message: "Tidak dapat memuat CV." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { user, error } = await getApplicant();
    if (error) return error;
    if (!isStoredUser(user)) {
      return NextResponse.json({ message: "Akun demo tidak menyimpan CV. Daftar atau masuk dengan akun asli." }, { status: 400 });
    }

    const form = await request.formData();
    const file = form.get("cv");
    if (!file || typeof file === "string" || !file.size) {
      return NextResponse.json({ message: "Pilih file PDF terlebih dahulu." }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ message: "Ukuran CV maksimal 4 MB." }, { status: 413 });
    }

    const data = Buffer.from(await file.arrayBuffer());
    if (data.subarray(0, 5).toString("latin1") !== "%PDF-") {
      return NextResponse.json({ message: "File harus berformat PDF." }, { status: 400 });
    }

    const name = String(file.name || "").replace(/[\\/\u0000-\u001f]/g, "").trim().slice(0, 150) || "cv.pdf";

    // 1 pelamar = 1 CV utama; unggah baru menggantikan yang lama.
    const result = await query(
      `INSERT INTO cvs (user_id, cv_type, title, file_name, file_size, file_type, file_data, is_primary)
       VALUES ($1, 'pdf', $2, $3, $4, 'application/pdf', $5, TRUE)
       ON CONFLICT (user_id) WHERE is_primary DO UPDATE SET
         cv_type = 'pdf', title = EXCLUDED.title, file_name = EXCLUDED.file_name,
         file_size = EXCLUDED.file_size, file_type = EXCLUDED.file_type, file_data = EXCLUDED.file_data,
         file_url = NULL, form_data = NULL, created_at = NOW()
       RETURNING file_name, file_size, created_at`,
      [user.id, name, name, data.length, data],
    );
    return NextResponse.json({ message: "CV berhasil disimpan.", cv: toCv(result.rows[0]) });
  } catch (error) {
    console.error("CV upload error:", error.message);
    return NextResponse.json({ message: "CV gagal disimpan. Pastikan SQL tambahan sudah dijalankan di Supabase." }, { status: 500 });
  }
}
