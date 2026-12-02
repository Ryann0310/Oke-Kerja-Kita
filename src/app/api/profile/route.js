import { NextResponse } from "next/server";
import { query } from "../../../lib/db";
import { authorize, demoBlocked, fail, isStoredUser } from "../../../lib/api-auth";

const clean = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

// Profil pelamar: nama (tabel users) + telepon & tentang saya (tabel applicant_profiles).
export async function GET() {
  try {
    const { user, error } = await authorize(["applicant"]);
    if (error) return error;
    if (!isStoredUser(user)) return NextResponse.json({ profile: null });
    const result = await query(
      "SELECT u.name, u.email, p.phone, p.about FROM users u LEFT JOIN applicant_profiles p ON p.user_id = u.id WHERE u.id = $1",
      [user.id],
    );
    const row = result.rows[0];
    return NextResponse.json({ profile: { name: row.name, email: row.email, phone: row.phone || "", about: row.about || "" } });
  } catch (error) {
    console.error("Profile load error:", error.message);
    return fail("Profil tidak dapat dimuat.", 500);
  }
}

export async function PUT(request) {
  try {
    const { user, error } = await authorize(["applicant"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();
    const body = await request.json();
    const name = clean(body.name, 140);
    const phone = clean(body.phone, 30);
    if (name.length < 2) return fail("Nama minimal 2 karakter.");
    if (phone && !/^[0-9+\-\s()]{6,30}$/.test(phone)) return fail("Nomor telepon hanya boleh berisi angka, spasi, + dan -.");

    await query("UPDATE users SET name = $1 WHERE id = $2", [name, user.id]);
    await query(
      `INSERT INTO applicant_profiles (user_id, phone, about) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET phone = EXCLUDED.phone, about = EXCLUDED.about`,
      [user.id, phone || null, clean(body.about, 2000) || null],
    );
    return NextResponse.json({ message: "Profil berhasil disimpan." });
  } catch (error) {
    console.error("Profile save error:", error.message);
    return fail("Profil gagal disimpan.", 500);
  }
}
