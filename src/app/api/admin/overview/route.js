import { NextResponse } from "next/server";
import { query } from "../../../../lib/db";
import { authorize, fail, isStoredUser } from "../../../../lib/api-auth";
import { listManagedJobs } from "../../../../lib/jobs";

// Semua data panel admin dalam satu panggilan (dipanggil berkala agar tampil real-time).
export async function GET() {
  try {
    const { user, error } = await authorize(["admin"]);
    if (error) return error;
    if (!isStoredUser(user)) return NextResponse.json({ demo: true });

    const [stats, jobs, companies, users, categories] = await Promise.all([
      query(`SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM users WHERE role = 'applicant') AS applicants,
        (SELECT COUNT(*) FROM users WHERE role = 'company') AS company_users,
        (SELECT COUNT(*) FROM companies) AS companies,
        (SELECT COUNT(*) FROM jobs WHERE status = 'Buka' AND moderation_status = 'Disetujui') AS jobs_active,
        (SELECT COUNT(*) FROM jobs WHERE moderation_status = 'Menunggu') AS jobs_pending,
        (SELECT COUNT(*) FROM applications) AS applications`),
      listManagedJobs(user),
      query(`SELECT c.id, c.name, c.location, c.status, COUNT(j.id) AS total_jobs,
               COUNT(j.id) FILTER (WHERE j.moderation_status = 'Menunggu') AS pending_jobs
             FROM companies c LEFT JOIN jobs j ON j.company_id = c.id
             GROUP BY c.id ORDER BY pending_jobs DESC, c.created_at DESC`),
      query("SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC LIMIT 300"),
      query(`SELECT k.id, k.name, COUNT(j.id) AS job_count FROM categories k
             LEFT JOIN jobs j ON j.category_id = k.id GROUP BY k.id ORDER BY k.name`),
    ]);

    const s = stats.rows[0];
    return NextResponse.json({
      updatedAt: new Date().toISOString(),
      stats: {
        users: Number(s.users), applicants: Number(s.applicants), companyUsers: Number(s.company_users), companies: Number(s.companies),
        jobsActive: Number(s.jobs_active), jobsPending: Number(s.jobs_pending), applications: Number(s.applications),
      },
      jobs,
      companies: companies.rows.map((row) => ({ id: String(row.id), name: row.name, location: row.location, status: row.status, totalJobs: Number(row.total_jobs), pendingJobs: Number(row.pending_jobs) })),
      users: users.rows.map((row) => ({ id: String(row.id), name: row.name, email: row.email, role: row.role, createdAt: row.created_at })),
      categories: categories.rows.map((row) => ({ id: String(row.id), name: row.name, jobCount: Number(row.job_count) })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin overview error:", error.message);
    return fail("Data admin tidak dapat dimuat.", 500);
  }
}
