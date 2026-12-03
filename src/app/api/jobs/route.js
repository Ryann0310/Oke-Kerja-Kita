import { NextResponse } from "next/server";
import { authorize, demoBlocked, fail, isStoredUser } from "../../../lib/api-auth";
import { ensureCompany, InputError, insertJob, listPublicJobs, parseJobInput } from "../../../lib/jobs";

// Daftar lowongan publik (dibaca halaman beranda).
export async function GET() {
  try {
    return NextResponse.json({ jobs: await listPublicJobs() });
  } catch (error) {
    console.error("Jobs list error:", error.message);
    return fail("Tidak dapat memuat lowongan.", 500);
  }
}

// Perusahaan menambah lowongan. Lowongan berstatus "Menunggu" dan baru tayang setelah disetujui admin.
export async function POST(request) {
  try {
    const { user, error } = await authorize(["company"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();

    const input = parseJobInput(await request.json());
    const companyId = await ensureCompany(user);
    const job = await insertJob(companyId, input, "Menunggu");
    return NextResponse.json({ message: "Lowongan dikirim dan menunggu persetujuan admin.", job }, { status: 201 });
  } catch (error) {
    if (error instanceof InputError) return fail(error.message);
    console.error("Job create error:", error.message);
    return fail("Lowongan gagal disimpan. Pastikan SQL tambahan sudah dijalankan di Supabase.", 500);
  }
}
