import { query } from "../../../../../lib/db";
import { authorize, fail, isStoredUser } from "../../../../../lib/api-auth";
import { cvResponse } from "../../../../../lib/cv";

// Pratinjau CV pada sebuah lamaran: pelamar sendiri, perusahaan pemilik lowongan, atau admin.
export async function GET(_request, { params }) {
  try {
    const { user, error } = await authorize(["applicant", "company", "admin"]);
    if (error) return error;
    if (!isStoredUser(user)) return fail("CV tidak ditemukan.", 404);
    const { id } = await params;
    if (!/^\d+$/.test(id)) return fail("CV tidak ditemukan.", 404);

    const result = await query(
      `SELECT a.cv_id, a.applicant_id, c.owner_id FROM applications a
       JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id WHERE a.id = $1`,
      [id],
    );
    const row = result.rows[0];
    const allowed = row && (user.role === "admin" || String(row.owner_id) === String(user.id) || String(row.applicant_id) === String(user.id));
    if (!allowed || !row.cv_id) return fail("CV tidak ditemukan.", 404);
    return await cvResponse(row.cv_id);
  } catch (error) {
    console.error("Application CV error:", error.message);
    return fail("Tidak dapat membuka CV.", 500);
  }
}
