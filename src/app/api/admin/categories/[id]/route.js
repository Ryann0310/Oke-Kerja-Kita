import { NextResponse } from "next/server";
import { query } from "../../../../../lib/db";
import { authorize, demoBlocked, fail, isStoredUser } from "../../../../../lib/api-auth";

// Admin mengganti nama kategori.
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await authorize(["admin"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();
    const { id } = await params;
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    if (!/^\d+$/.test(id) || name.length < 2) return fail("Data tidak valid.");
    const result = await query("UPDATE categories SET name = $1 WHERE id = $2 RETURNING id", [name, id]);
    if (!result.rows[0]) return fail("Kategori tidak ditemukan.", 404);
    return NextResponse.json({ message: "Kategori diperbarui." });
  } catch (error) {
    if (error.code === "23505") return fail("Nama kategori sudah dipakai.", 409);
    console.error("Category update error:", error.message);
    return fail("Kategori gagal diperbarui.", 500);
  }
}

// Admin menghapus kategori (lowongan yang memakainya menjadi "Lainnya").
export async function DELETE(_request, { params }) {
  try {
    const { user, error } = await authorize(["admin"]);
    if (error) return error;
    if (!isStoredUser(user)) return demoBlocked();
    const { id } = await params;
    if (!/^\d+$/.test(id)) return fail("Data tidak valid.");
    const result = await query("DELETE FROM categories WHERE id = $1 RETURNING id", [id]);
    if (!result.rows[0]) return fail("Kategori tidak ditemukan.", 404);
    return NextResponse.json({ message: "Kategori dihapus." });
  } catch (error) {
    console.error("Category delete error:", error.message);
    return fail("Kategori gagal dihapus.", 500);
  }
}
