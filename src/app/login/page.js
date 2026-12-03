"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "../../components/Icon";

const dashboardForRole = {
  applicant: "/dashboard/pelamar",
  company: "/dashboard/perusahaan",
  admin: "/dashboard/admin",
};

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Tidak dapat masuk.");
      }

      router.replace(dashboardForRole[result.user.role] || "/");
      router.refresh();
    } catch (requestError) {
      setError(requestError.message || "Terjadi kesalahan. Periksa koneksi database.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-promo">
        <Link href="/" className="brand auth-brand">
          <img
            src="/logodl.png"
            alt="Logo KerjaKita"
            style={{
              width: "200px",
              height: "200px",
              objectFit: "contain",
            }}
          />
        </Link>

        <div className="auth-promo-copy">
          <h2>Langkah pertama menuju karier impian Anda.</h2>

          <ul>
            <li>
              <Icon name="check" size={20} />
              Ribuan lowongan dari perusahaan terverifikasi
            </li>

            <li>
              <Icon name="check" size={20} />
              Lamar dengan CV PDF atau CV form dalam hitungan detik
            </li>

            <li>
              <Icon name="check" size={20} />
              Pantau status seleksi secara real-time
            </li>
          </ul>
        </div>
      </section>

      <section className="auth-content">
        <div className="auth-card">
          <div className="auth-heading">
            <h1>Masuk ke akun Anda</h1>
            <p>Gunakan email dan kata sandi yang terdaftar.</p>
          </div>

          <form onSubmit={handleLogin} className="auth-form">
            <label>
              Email
              <input type="email" autoComplete="email" placeholder="nama@email.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>

            <label>
              Kata sandi
              <input type="password" autoComplete="current-password" placeholder="Masukkan kata sandi" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </label>

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <button className="button button-primary button-block auth-submit" type="submit" disabled={loading}>
              {loading ? "Memproses..." : "Masuk"}
            </button>
          </form>

          {/* INFORMASI AKUN PENGUJIAN */}
          <p
            style={{
              marginTop: "18px",
              color: "#888888",
              fontSize: "12px",
              lineHeight: "1.8",
              textAlign: "center",
            }}
          >
            <strong>Informasi Akun Pengujian:</strong>
            <br />
            Pelamar: ryan3@mail.com | Password: ryanajadeh
            <br />
            Perusahaan: fiyanimuy@mail.com | Password: akusayang
            <br />
            Admin: admin@kerjakita.test | Password: KerjaKita@Admin26
          </p>

          <p className="auth-bottom">
            Belum punya akun? <Link href="/daftar">Daftar sekarang</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
