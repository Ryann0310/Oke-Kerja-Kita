import { NextResponse } from "next/server";
import { query } from "../../../../lib/db";
import { authorize, demoBlocked, fail, isStoredUser } from "../../../../lib/api-auth";

const STATUSES = ["Dikirim", "Diproses", "Wawancara", "Diterima", "Ditolak"];

// Perusahaan (pemilik lowongan) atau admin memperbarui status seleksi.
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await authorize(["company", "admin"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();
    const { id } = await params;
    const { status } = await request.json();
    if (!/^\d+$/.test(id) || !STATUSES.includes(status)) return fail("Data tidak valid.");

    const result = await query(
      `UPDATE applications a SET status = $1
       FROM jobs j JOIN companies c ON c.id = j.company_id
       WHERE a.id = $2 AND j.id = a.job_id AND ($3::boolean OR c.owner_id = $4) RETURNING a.id`,
      [status, id, user.role === "admin", user.id],
    );
    if (!result.rows[0]) return fail("Lamaran tidak ditemukan.", 404);
    return NextResponse.json({ message: "Status diperbarui." });
  } catch (error) {
    console.error("Application status error:", error.message);
    return fail("Status gagal diperbarui.", 500);
  }
}
