import { NextResponse } from "next/server";
import { query } from "../../../../lib/db";
import { authorize, demoBlocked, fail, isStoredUser } from "../../../../lib/api-auth";

// Moderasi lowongan oleh admin: Disetujui / Ditolak.
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await authorize(["admin"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();
    const { id } = await params;
    const { status } = await request.json();
    if (!/^\d+$/.test(id) || !["Disetujui", "Ditolak", "Menunggu"].includes(status)) return fail("Data tidak valid.");
    const result = await query("UPDATE jobs SET moderation_status = $1 WHERE id = $2 RETURNING id", [status, id]);
    if (!result.rows[0]) return fail("Lowongan tidak ditemukan.", 404);
    return NextResponse.json({ message: "Status lowongan diperbarui." });
  } catch (error) {
    console.error("Job moderation error:", error.message);
    return fail("Status lowongan gagal diperbarui.", 500);
  }
}

// Hapus lowongan: admin (semua) atau perusahaan pemiliknya.
export async function DELETE(_request, { params }) {
  try {
    const { user, error } = await authorize(["admin", "company"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();
    const { id } = await params;
    if (!/^\d+$/.test(id)) return fail("Data tidak valid.");
    const result = await query(
      "DELETE FROM jobs WHERE id = $1 AND ($2::boolean OR company_id IN (SELECT id FROM companies WHERE owner_id = $3)) RETURNING id",
      [id, user.role === "admin", user.id],
    );
    if (!result.rows[0]) return fail("Lowongan tidak ditemukan.", 404);
    return NextResponse.json({ message: "Lowongan dihapus." });
  } catch (error) {
    console.error("Job delete error:", error.message);
    return fail("Lowongan gagal dihapus.", 500);
  }
}
