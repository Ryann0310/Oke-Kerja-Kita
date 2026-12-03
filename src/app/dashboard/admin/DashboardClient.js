"use client";

import { useEffect, useState } from "react";
import DashboardShell from "../../../components/DashboardShell";
import Icon from "../../../components/Icon";
import { moderationJobs as demoJobs } from "../../../lib/demo-data";

const POLL_MS = 10000; // data dimuat ulang otomatis tiap 10 detik
const roleLabel = { applicant: "Pelamar", company: "Perusahaan", admin: "Admin" };
const userTabs = [["Semua", null], ["Pelamar", "applicant"], ["Perusahaan", "company"], ["Admin", "admin"]];
const json = { "Content-Type": "application/json" };

// Data contoh khusus akun demo (hanya saat development); akun admin asli membaca database.
const demoOverview = {
  stats: { users: 3, applicants: 2, companyUsers: 1, companies: 4, jobsActive: 5, jobsPending: demoJobs.filter((job) => job.status === "Menunggu").length, applications: 4 },
  jobs: demoJobs,
  companies: ["Nusantara Tech", "Karya Digital Indo", "Fintek Nusantara", "Solusi Bersama"].map((name, index) => ({ id: String(index + 1), name, location: null, status: "Terverifikasi", totalJobs: 1, pendingJobs: 0 })),
  users: [
    { id: "1", name: "Siti Rahma", email: "siti@email.com", role: "applicant", createdAt: null },
    { id: "2", name: "Rina Wijaya", email: "hr@nusantaratech.id", role: "company", createdAt: null },
    { id: "3", name: "Budi Santoso", email: "budi@email.com", role: "applicant", createdAt: null },
  ],
  categories: ["Teknologi Informasi", "Desain & Kreatif", "Keuangan & Akuntansi", "Pemasaran", "Layanan Pelanggan", "Sumber Daya Manusia"].map((name, index) => ({ id: String(index + 1), name, jobCount: 0 })),
  updatedAt: null,
};

const dateText = (value) => (value ? new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "");

export default function AdminDashboard({ user }) {
  const isStored = /^\d+$/.test(String(user.id)); // akun demo memakai data contoh
  const [active, setActive] = useState("Moderasi Lowongan");
  const [filter, setFilter] = useState("Menunggu");
  const [userFilter, setUserFilter] = useState("Semua");
  const [data, setData] = useState(isStored ? null : demoOverview);
  const [loadError, setLoadError] = useState("");
  const [tick, setTick] = useState(0);
  const [newCategory, setNewCategory] = useState("");
  const [toast, setToast] = useState("");

  // Muat data dari database sekarang, lalu ulangi tiap 10 detik (dan saat tab kembali dibuka).
  useEffect(() => {
    if (!isStored) return;
    let cancelled = false;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/admin/overview", { cache: "no-store" });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.message || "Gagal memuat data.");
        if (!cancelled) { setData(body); setLoadError(""); }
      } catch (error) {
        if (!cancelled) setLoadError(error.message);
      }
    };
    load();
    const timer = window.setInterval(load, POLL_MS);
    const onVisible = () => load();
    document.addEventListener("visibilitychange", onVisible);
    return () => { cancelled = true; window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [isStored, tick]);

  const menu = [
    { label: "Ringkasan", icon: "gauge", onClick: () => setActive("Ringkasan") },
    { label: "Moderasi Lowongan", icon: "shield", onClick: () => setActive("Moderasi Lowongan") },
    { label: "Pengguna", icon: "user", onClick: () => setActive("Pengguna") },
    { label: "Kategori", icon: "list", onClick: () => setActive("Kategori") },
    { label: "Perusahaan", icon: "building", onClick: () => setActive("Perusahaan") },
  ];

  const flash = (text) => { setToast(text); window.setTimeout(() => setToast(""), 2800); };

  // Menjalankan aksi admin ke database, lalu memuat ulang data.
  const act = async (url, options, success) => {
    if (!isStored) { flash("Akun demo: perubahan tidak disimpan ke database."); return false; }
    try {
      const res = await fetch(url, options);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || "Aksi gagal.");
      flash(success || body.message);
      setTick((value) => value + 1);
      return true;
    } catch (error) {
      flash(error.message);
      return false;
    }
  };

  const moderate = async (job, status) => {
    const ok = await act(`/api/jobs/${job.id}`, { method: "PATCH", headers: json, body: JSON.stringify({ status }) }, `“${job.title}” ${status.toLowerCase()}`);
    if (ok) setData((current) => ({ ...current, jobs: current.jobs.map((item) => item.id === job.id ? { ...item, status } : item) }));
  };
  const removeJob = async (job) => {
    if (!window.confirm(`Hapus lowongan “${job.title}” beserta lamarannya?`)) return;
    const ok = await act(`/api/jobs/${job.id}`, { method: "DELETE" }, `Lowongan “${job.title}” dihapus`);
    if (ok) setData((current) => ({ ...current, jobs: current.jobs.filter((item) => item.id !== job.id) }));
  };
  const setCompanyStatus = (company, status) => act(`/api/admin/companies/${company.id}`, { method: "PATCH", headers: json, body: JSON.stringify({ status }) }, `${company.name}: ${status}`);
  const addCategory = async () => {
    if (await act("/api/admin/categories", { method: "POST", headers: json, body: JSON.stringify({ name: newCategory }) })) setNewCategory("");
  };
  const renameCategory = (item) => {
    const name = window.prompt("Nama kategori baru:", item.name);
    if (name && name.trim() && name.trim() !== item.name) act(`/api/admin/categories/${item.id}`, { method: "PATCH", headers: json, body: JSON.stringify({ name }) });
  };
  const deleteCategory = (item) => {
    if (window.confirm(`Hapus kategori “${item.name}”? Lowongan yang memakainya menjadi “Lainnya”.`)) act(`/api/admin/categories/${item.id}`, { method: "DELETE" });
  };

  const liveBar = (
    <div className="admin-live-bar">
      <span className={`admin-live-dot ${loadError ? "off" : ""}`} />
      <span>{isStored ? (data?.updatedAt ? `Data langsung dari database · diperbarui ${new Date(data.updatedAt).toLocaleTimeString("id-ID")}` : "Memuat data dari database...") : "Data contoh (akun demo, tidak tersambung ke database)"}</span>
      {isStored && <button className="button button-outline button-xs" onClick={() => setTick((value) => value + 1)}>Segarkan</button>}
      {loadError && <span className="form-error admin-live-error">{loadError}</span>}
    </div>
  );

  const stats = data?.stats;
  const jobs = data?.jobs || [];
  const shown = jobs.filter((job) => filter === "Semua" || job.status === filter);
  const countOf = (tab) => (tab === "Semua" ? jobs.length : jobs.filter((job) => job.status === tab).length);
  const roleFilter = userTabs.find(([label]) => label === userFilter)?.[1];
  const shownUsers = (data?.users || []).filter((item) => !roleFilter || item.role === roleFilter);

  return (
    <DashboardShell role="Admin" name={user.name} headerName={user.name} active={active} items={menu}>
      {!data && <div className="panel-card"><h1>Memuat data...</h1><p className="panel-subtitle">{loadError || "Mengambil data terbaru dari database."}</p></div>}

      {data && active === "Moderasi Lowongan" && <>
        <div className="dashboard-title-row"><div><h1>Moderasi Lowongan</h1><p>Tinjau dan kelola lowongan yang dikirim perusahaan.</p></div></div>
        {liveBar}
        <div className="moderation-tabs">{["Menunggu", "Disetujui", "Ditolak", "Semua"].map((tab) => <button key={tab} className={filter === tab ? "active" : ""} onClick={() => setFilter(tab)}>{tab} ({countOf(tab)})</button>)}</div>
        <div className="moderation-list">
          {shown.map((job) => (
            <article className="moderation-card" key={job.id}>
              <div className="moderation-info">
                <div className="moderation-heading"><h2>{job.title}</h2><span className={`status-pill ${job.status === "Disetujui" ? "success" : job.status === "Ditolak" ? "danger" : "warning"}`}>{job.status === "Menunggu" ? "Menunggu Moderasi" : job.status}</span></div>
                <p>{job.company} · {job.category} · {job.location} · {job.salary}</p>
                <small>Diajukan {job.date}</small>
                <details>
                  <summary>Lihat detail</summary>
                  <p>{job.description || `Lowongan ini diajukan oleh ${job.company}.`}</p>
                  {job.requirements?.length > 0 && <ul className="moderation-requirements">{job.requirements.map((item) => <li key={item}>{item}</li>)}</ul>}
                </details>
              </div>
              <div className="moderation-actions">
                {job.status !== "Disetujui" && <button className="button button-primary button-small" onClick={() => moderate(job, "Disetujui")}><Icon name="check" size={15} /> Setujui</button>}
                {job.status !== "Ditolak" && <button className="button button-outline button-small" onClick={() => moderate(job, "Ditolak")}><Icon name="close" size={15} /> Tolak</button>}
                <button className="icon-action danger-text" aria-label="Hapus lowongan" onClick={() => removeJob(job)}><Icon name="trash" size={17} /></button>
              </div>
            </article>
          ))}
          {shown.length === 0 && <div className="empty-state"><strong>Tidak ada lowongan pada kategori ini.</strong><span>Lowongan baru dari perusahaan akan muncul di sini otomatis.</span></div>}
        </div>
      </>}

      {data && active === "Ringkasan" && <>
        <div className="dashboard-title-row"><div><h1>Ringkasan Admin</h1><p>Ikhtisar aktivitas platform KerjaKita.</p></div></div>
        {liveBar}
        <div className="status-summary-grid admin-summary">
          <div className="summary-card"><span>Total pengguna</span><strong>{stats.users}</strong></div>
          <div className="summary-card"><span>Perusahaan</span><strong>{stats.companies}</strong></div>
          <div className="summary-card"><span>Lowongan aktif</span><strong>{stats.jobsActive}</strong></div>
          <div className="summary-card"><span>Menunggu moderasi</span><strong>{stats.jobsPending}</strong></div>
        </div>
        <div className="panel-card">
          <h2>Aktivitas moderasi terbaru</h2>
          <p className="panel-subtitle">{stats.applicants} pelamar · {stats.companyUsers} akun perusahaan · {stats.applications} lamaran masuk. {stats.jobsPending > 0 ? `${stats.jobsPending} lowongan menunggu persetujuan.` : "Tidak ada lowongan yang menunggu persetujuan."}</p>
          <button className="button button-primary" onClick={() => { setFilter("Menunggu"); setActive("Moderasi Lowongan"); }}>Buka moderasi</button>
        </div>
      </>}

      {data && active === "Pengguna" && <div className="panel-card">
        <h1>Pengguna</h1>
        <p className="panel-subtitle">Daftar pengguna yang terdaftar di KerjaKita ({data.users.length} akun).</p>
        {liveBar}
        <div className="moderation-tabs">{userTabs.map(([label]) => <button key={label} className={userFilter === label ? "active" : ""} onClick={() => setUserFilter(label)}>{label}</button>)}</div>
        <div className="simple-table">
          <div className="simple-table-head"><span>Nama</span><span>Email</span><span>Peran · Terdaftar</span></div>
          {shownUsers.map((item) => <div className="simple-table-row" key={item.id}><strong>{item.name}</strong><span>{item.email}</span><span>{roleLabel[item.role] || item.role}{item.createdAt ? ` · ${dateText(item.createdAt)}` : ""}</span></div>)}
          {shownUsers.length === 0 && <div className="simple-table-row"><span>Belum ada pengguna.</span></div>}
        </div>
      </div>}

      {data && active === "Kategori" && <div className="panel-card">
        <h1>Kategori Lowongan</h1>
        <p className="panel-subtitle">Kategori pekerjaan yang tersedia pada platform.</p>
        {liveBar}
        <div className="category-add"><input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} maxLength={100} placeholder="Nama kategori baru" /><button className="button button-primary button-small" onClick={addCategory} disabled={newCategory.trim().length < 2}>Tambah</button></div>
        <div className="category-admin-list">
          {data.categories.map((item) => <div key={item.id}><span>{item.name} <small className="category-count">{item.jobCount} lowongan</small></span><span className="company-admin-actions"><button className="button button-outline button-xs" onClick={() => renameCategory(item)}>Edit</button><button className="button button-outline button-xs" onClick={() => deleteCategory(item)}>Hapus</button></span></div>)}
          {data.categories.length === 0 && <div><span>Belum ada kategori.</span></div>}
        </div>
      </div>}

      {data && active === "Perusahaan" && <div className="panel-card">
        <h1>Perusahaan</h1>
        <p className="panel-subtitle">Perusahaan terdaftar dan lowongan barunya yang menunggu moderasi.</p>
        {liveBar}
        <div className="category-admin-list">
          {data.companies.map((item) => (
            <div key={item.id}>
              <span className="company-admin-name"><strong>{item.name}</strong>{item.pendingJobs > 0 && <b className="company-new-badge">{item.pendingJobs} lowongan baru</b>}<small>{item.totalJobs} lowongan{item.location ? ` · ${item.location}` : ""}</small></span>
              <span className="company-admin-actions">
                <span className={`status-pill ${item.status === "Terverifikasi" ? "success" : item.status === "Ditangguhkan" ? "danger" : "warning"}`}>{item.status}</span>
                {item.status !== "Terverifikasi" && <button className="button button-outline button-xs" onClick={() => setCompanyStatus(item, "Terverifikasi")}>Verifikasi</button>}
                {item.status !== "Ditangguhkan" && <button className="button button-outline button-xs" onClick={() => setCompanyStatus(item, "Ditangguhkan")}>Tangguhkan</button>}
              </span>
            </div>
          ))}
          {data.companies.length === 0 && <div><span>Belum ada perusahaan.</span></div>}
        </div>
      </div>}

      {toast && <div className="toast"><Icon name="check" size={17} />{toast}</div>}
    </DashboardShell>
  );
}
