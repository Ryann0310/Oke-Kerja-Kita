import { NextResponse } from "next/server";
import { query } from "../../../../lib/db";
import { getCurrentUser } from "../../../../lib/session";

// Membuka CV milik pelamar yang sedang login.
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ message: "Silakan masuk terlebih dahulu." }, { status: 401 });
    if (user.role !== "applicant" || !/^\d+$/.test(String(user.id))) {
      return NextResponse.json({ message: "CV tidak ditemukan." }, { status: 404 });
    }

    const result = await query(
      "SELECT file_name, file_data FROM cvs WHERE user_id = $1 AND is_primary AND file_data IS NOT NULL LIMIT 1",
      [user.id],
    );
    const row = result.rows[0];
    if (!row) return NextResponse.json({ message: "CV belum diunggah." }, { status: 404 });

    return new Response(new Uint8Array(row.file_data), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.file_name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("CV download error:", error.message);
    return NextResponse.json({ message: "Tidak dapat membuka CV." }, { status: 500 });
  }
}
