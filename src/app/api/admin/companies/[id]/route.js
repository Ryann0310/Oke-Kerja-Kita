import { NextResponse } from "next/server";
import { query } from "../../../../../lib/db";
import { authorize, demoBlocked, fail, isStoredUser } from "../../../../../lib/api-auth";

// Admin memverifikasi / menangguhkan perusahaan.
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await authorize(["admin"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();
    const { id } = await params;
    const { status } = await request.json();
    if (!/^\d+$/.test(id) || !["Menunggu", "Terverifikasi", "Ditangguhkan"].includes(status)) return fail("Data tidak valid.");
    const result = await query("UPDATE companies SET status = $1 WHERE id = $2 RETURNING id", [status, id]);
    if (!result.rows[0]) return fail("Perusahaan tidak ditemukan.", 404);
    return NextResponse.json({ message: "Status perusahaan diperbarui." });
  } catch (error) {
    console.error("Admin company status error:", error.message);
    return fail("Status perusahaan gagal diperbarui.", 500);
  }
}
