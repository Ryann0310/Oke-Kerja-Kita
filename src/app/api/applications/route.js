import { NextResponse } from "next/server";
import { query } from "../../../lib/db";
import { authorize, fail, isStoredUser } from "../../../lib/api-auth";
import { formatDate, relativeTime } from "../../../lib/jobs";

// Pelamar: lamaran miliknya. Perusahaan: pelamar pada lowongan miliknya.
export async function GET() {
  try {
    const { user, error } = await authorize(["applicant", "company"]);
    if (error) return error;
    if (!isStoredUser(user)) return NextResponse.json({ applications: null });

    if (user.role === "applicant") {
      const result = await query(
        `SELECT a.id, a.status, a.updated_at, j.title, c.name AS company
         FROM applications a JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id
         WHERE a.applicant_id = $1 ORDER BY a.created_at DESC`,
        [user.id],
      );
      return NextResponse.json({
        applications: result.rows.map((row) => ({ id: row.id, title: row.title, company: row.company, status: row.status, updated: `diperbarui ${relativeTime(row.updated_at)}` })),
      });
    }

    const result = await query(
      `SELECT a.id, a.status, a.created_at, a.cv_id, u.name, u.email, j.title
       FROM applications a JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id JOIN users u ON u.id = a.applicant_id
       WHERE c.owner_id = $1 ORDER BY a.created_at DESC`,
      [user.id],
    );
    return NextResponse.json({
      applications: result.rows.map((row) => ({ id: row.id, name: row.name, email: row.email, title: row.title, date: formatDate(row.created_at), status: row.status, hasCv: row.cv_id != null })),
    });
  } catch (error) {
    console.error("Applications list error:", error.message);
    return fail("Tidak dapat memuat lamaran.", 500);
  }
}
