import { NextResponse } from "next/server";
import { query } from "../../../lib/db";
import { fail } from "../../../lib/api-auth";

// Daftar kategori untuk form tambah lowongan.
export async function GET() {
  try {
    const result = await query("SELECT name FROM categories ORDER BY name");
    return NextResponse.json({ categories: result.rows.map((row) => row.name) });
  } catch (error) {
    console.error("Categories error:", error.message);
    return fail("Kategori tidak dapat dimuat.", 500);
  }
}
