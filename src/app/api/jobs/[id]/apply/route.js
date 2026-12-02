import { NextResponse } from "next/server";
import { query } from "../../../../../lib/db";
import { authorize, demoBlocked, fail, isStoredUser } from "../../../../../lib/api-auth";
import { CvError, getPrimaryCv, saveCv } from "../../../../../lib/cv";

// Pelamar melamar lowongan: lamaran disimpan di tabel applications.
export async function POST(request, { params }) {
  try {
    const { user, error } = await authorize(["applicant"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();

    const { id } = await params;
    if (!/^\d+$/.test(id)) return fail("Lowongan tidak ditemukan.", 404);
    const job = await query(
      `SELECT j.id FROM jobs j JOIN companies c ON c.id = j.company_id
       WHERE j.id = $1 AND j.status = 'Buka' AND j.moderation_status = 'Disetujui' AND c.status <> 'Ditangguhkan'
         AND (j.deadline IS NULL OR j.deadline >= CURRENT_DATE)`,
      [id],
    );
    if (!job.rows[0]) return fail("Lowongan tidak ditemukan atau sudah ditutup.", 404);

    const duplicate = await query("SELECT 1 FROM applications WHERE job_id = $1 AND applicant_id = $2", [id, user.id]);
    if (duplicate.rows[0]) return fail("Anda sudah melamar lowongan ini.", 409);

    const form = await request.formData();
    const letter = String(form.get("letter") || "").trim().slice(0, 2000);
    let cvId = null;
    if (form.get("cvType") !== "form") {
      const file = form.get("file");
      if (file && typeof file !== "string" && file.size) {
        cvId = (await saveCv(user.id, file)).id; // file baru jadi CV utama pelamar
      } else {
        const saved = await getPrimaryCv(user.id);
        if (!saved) return fail("Pilih file CV PDF atau unggah CV di dashboard terlebih dahulu.");
        cvId = saved.id;
      }
    }

    await query("INSERT INTO applications (job_id, applicant_id, cv_id, cover_letter) VALUES ($1, $2, $3, $4)", [id, user.id, cvId, letter || null]);
    return NextResponse.json({ message: "Lamaran berhasil dikirim." }, { status: 201 });
  } catch (error) {
    if (error instanceof CvError) return fail(error.message, error.status);
    if (error.code === "23505") return fail("Anda sudah melamar lowongan ini.", 409);
    console.error("Apply error:", error.message);
    return fail("Lamaran gagal disimpan. Coba lagi.", 500);
  }
}
