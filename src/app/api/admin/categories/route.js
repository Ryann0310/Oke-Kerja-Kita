import { NextResponse } from "next/server";
import { query } from "../../../../lib/db";
import { authorize, demoBlocked, fail, isStoredUser } from "../../../../lib/api-auth";

// Admin menambah kategori lowongan.
export async function POST(request) {
  try {
    const { user, error } = await authorize(["admin"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    if (name.length < 2) return fail("Nama kategori minimal 2 karakter.");
    const result = await query("INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO NOTHING RETURNING id", [name]);
    if (!result.rows[0]) return fail("Kategori sudah ada.", 409);
    return NextResponse.json({ message: "Kategori ditambahkan." }, { status: 201 });
  } catch (error) {
    console.error("Category create error:", error.message);
    return fail("Kategori gagal ditambahkan.", 500);
  }
}
