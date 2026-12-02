import { NextResponse } from "next/server";
import { query } from "../../../../lib/db";
import { authorize, demoBlocked, fail, isStoredUser } from "../../../../lib/api-auth";
import { ensureCompany } from "../../../../lib/jobs";

const clean = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export async function GET() {
  try {
    const { user, error } = await authorize(["company"]);
    if (error) return error;
    if (!isStoredUser(user)) return NextResponse.json({ profile: null });
    const result = await query("SELECT name, industry, location, description FROM companies WHERE owner_id = $1", [user.id]);
    const row = result.rows[0];
    return NextResponse.json({
      profile: { name: row?.name || user.name, industry: row?.industry || "", location: row?.location || "", description: row?.description || "" },
    });
  } catch (error) {
    console.error("Company profile load error:", error.message);
    return fail("Profil perusahaan tidak dapat dimuat.", 500);
  }
}

export async function PUT(request) {
  try {
    const { user, error } = await authorize(["company"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();
    const body = await request.json();
    const name = clean(body.name, 160);
    if (name.length < 2) return fail("Nama perusahaan minimal 2 karakter.");

    await ensureCompany(user); // buat profil jika perusahaan baru mendaftar
    await query(
      "UPDATE companies SET name = $1, industry = $2, location = $3, description = $4 WHERE owner_id = $5",
      [name, clean(body.industry, 100) || null, clean(body.location, 100) || null, clean(body.description, 2000) || null, user.id],
    );
    return NextResponse.json({ message: "Profil perusahaan berhasil disimpan." });
  } catch (error) {
    if (error.code === "23505") return fail("Nama perusahaan sudah dipakai perusahaan lain.", 409);
    console.error("Company profile save error:", error.message);
    return fail("Profil gagal disimpan. Pastikan SQL tambahan sudah dijalankan di Supabase.", 500);
  }
}
