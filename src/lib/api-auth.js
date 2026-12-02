import { NextResponse } from "next/server";
import { getCurrentUser } from "./session";

export const isStoredUser = (user) => /^\d+$/.test(String(user?.id));
export const fail = (message, status = 400) => NextResponse.json({ message }, { status });
export const demoBlocked = () => fail("Akun demo tidak menyimpan data. Daftar atau masuk dengan akun asli.");

// Memastikan pengguna sudah login dan perannya sesuai.
export async function authorize(roles) {
  const user = await getCurrentUser();
  if (!user) return { error: fail("Silakan masuk terlebih dahulu.", 401) };
  if (roles && !roles.includes(user.role)) return { error: fail("Akses ditolak untuk peran Anda.", 403) };
  return { user };
}
