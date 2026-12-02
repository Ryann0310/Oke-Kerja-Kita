import { NextResponse } from "next/server";
import { authorize, fail, isStoredUser } from "../../../../lib/api-auth";
import { listManagedJobs } from "../../../../lib/jobs";

// Lowongan milik perusahaan yang login, atau semua lowongan untuk admin.
export async function GET() {
  try {
    const { user, error } = await authorize(["company", "admin"]);
    if (error) return error;
    if (!isStoredUser(user)) return NextResponse.json({ jobs: [] });
    return NextResponse.json({ jobs: await listManagedJobs(user) });
  } catch (error) {
    console.error("Manage jobs error:", error.message);
    return fail("Tidak dapat memuat lowongan.", 500);
  }
}
