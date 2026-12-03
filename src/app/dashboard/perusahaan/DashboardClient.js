"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardShell from "../../../components/DashboardShell";
import Icon from "../../../components/Icon";
import JobFormModal from "../../../components/JobFormModal";
import { applicants as initialApplicants, jobs } from "../../../lib/demo-data";

const statusOptions = ["Dikirim", "Diproses", "Wawancara", "Diterima", "Ditolak"];

export default function CompanyDashboard({ user }) {
  const [active, setActive] = useState("Pelamar");
  const [selectedJob, setSelectedJob] = useState("Semua lowongan");
  const isStored = /^\d+$/.test(String(user.id)); // akun demo memakai data contoh
  const [rows, setRows] = useState(isStored ? [] : initialApplicants);
  const [myJobs, setMyJobs] = useState(isStored ? [] : jobs.filter((job) => job.company === "Nusantara Tech"));
  const [showJobForm, setShowJobForm] = useState(false);
  const [profile, setProfile] = useState(isStored
    ? { name: user.name, industry: "", location: "", description: "" }
    : { name: "Nusantara Tech", industry: "Teknologi Informasi", location: "Jakarta, Indonesia", description: "Nusantara Tech adalah perusahaan teknologi yang mengembangkan solusi digital untuk bisnis di Indonesia." });
  const [profileBusy, setProfileBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [cvViewer, setCvViewer] = useState(null);

  // Pelamar, lowongan, dan profil perusahaan diambil dari database.
  useEffect(() => {
    if (!isStored) return;
    let cancelled = false;
    Promise.all([fetch("/api/applications"), fetch("/api/manage/jobs"), fetch("/api/company/profile")])
      .then(async ([a, j, p]) => [a.ok ? await a.json() : null, j.ok ? await j.json() : null, p.ok ? await p.json() : null])
      .then(([a, j, p]) => {
        if (cancelled) return;
        if (a?.applications) setRows(a.applications);
        if (j?.jobs) setMyJobs(j.jobs);
        if (p?.profile) setProfile(p.profile);
      })
      .catch(() => { /* data belum dapat dimuat */ });
    return () => { cancelled = true; };
  }, [isStored]);

  const menu = [
    { label: "Profil Perusahaan", icon: "building", onClick: () => setActive("Profil Perusahaan") },
    { label: "Lowongan", icon: "briefcase", onClick: () => setActive("Lowongan") },
    { label: "Pelamar", icon: "user", onClick: () => setActive("Pelamar") },
    { label: "Status Seleksi", icon: "list", onClick: () => setActive("Status Seleksi") },
  ];
  const visibleRows = rows.filter((row) => selectedJob === "Semua lowongan" || row.title === selectedJob);
  const flash = (text) => { setToast(text); window.setTimeout(() => setToast(""), 2800); };
  const updateStatus = async (id, status) => {
    const applicant = rows.find((row) => row.id === id);
    if (isStored) {
      const res = await fetch(`/api/applications/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      if (!res.ok) { flash("Status gagal diperbarui. Coba lagi."); return; }
    }
    setRows((current) => current.map((row) => row.id === id ? { ...row, status } : row));
    flash(`Status ${applicant?.name || "pelamar"} — ${status}`);
  };
  const onJobCreated = (job, message) => { setMyJobs((current) => [job, ...current]); setShowJobForm(false); flash(message); };
  const setField = (key) => (event) => setProfile((current) => ({ ...current, [key]: event.target.value }));
  const saveProfile = async () => {
    if (!isStored) { flash("Profil perusahaan disimpan (akun demo, tidak masuk database)"); return; }
    setProfileBusy(true);
    try {
      const res = await fetch("/api/company/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) });
      const data = await res.json().catch(() => ({}));
      flash(res.ok ? "Profil perusahaan berhasil disimpan" : data.message || "Profil gagal disimpan");
    } catch {
      flash("Profil gagal disimpan");
    } finally {
      setProfileBusy(false);
    }
  };

  return (
    <DashboardShell role="Perusahaan" name={user.name} headerName={user.name} active={active} items={menu}>
      {active === "Pelamar" && <>
        <div className="dashboard-title-row"><div><h1>Pelamar</h1><p>Kelola kandidat yang melamar lowongan perusahaan Anda.</p></div></div>
        <div className="toolbar-row"><div className="select-wrap compact"><select value={selectedJob} onChange={(e) => setSelectedJob(e.target.value)}><option>Semua lowongan</option>{[...new Set(rows.map((row) => row.title))].map((title) => <option key={title}>{title}</option>)}</select><Icon name="chevron" size={15}/></div><span className="muted-count">{visibleRows.length} pelamar</span></div>
        <div className="applicant-table-wrap"><table className="applicant-table"><thead><tr><th>Pelamar</th><th>Posisi</th><th>Tanggal</th><th>CV</th><th>Status Seleksi</th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.id}><td><strong>{row.name}</strong><small>{row.email}</small></td><td>{row.title}</td><td>{row.date}</td><td><button className="button button-outline button-xs" onClick={() => setCvViewer(row)}><Icon name="file" size={14}/> Lihat CV</button></td><td><div className="select-wrap table-select"><select value={row.status} onChange={(e) => updateStatus(row.id, e.target.value)}>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select><Icon name="chevron" size={14}/></div></td></tr>)}</tbody></table></div>
      </>}
      {active === "Profil Perusahaan" && <div className="panel-card profile-form"><h1>Profil Perusahaan</h1><p className="panel-subtitle">Kelola informasi yang ditampilkan kepada pencari kerja.</p><label>Nama perusahaan<input value={profile.name} onChange={setField("name")} maxLength={160}/></label><label>Bidang industri<input value={profile.industry} onChange={setField("industry")} maxLength={100}/></label><label>Lokasi<input value={profile.location} onChange={setField("location")} maxLength={100}/></label><label>Deskripsi<textarea value={profile.description} onChange={setField("description")} maxLength={2000}/></label><button className="button button-primary" onClick={saveProfile} disabled={profileBusy}>{profileBusy ? "Menyimpan..." : "Simpan perubahan"}</button></div>}
      {active === "Lowongan" && <><div className="dashboard-title-row"><div><h1>Lowongan</h1><p>Daftar lowongan yang dikelola {profile.name}.</p></div><button className="button button-primary" onClick={() => setShowJobForm(true)}><Icon name="plus" size={16}/> Tambah Lowongan</button></div><div className="company-job-list">{myJobs.length === 0 && <div className="empty-state"><strong>Belum ada lowongan</strong><span>Klik Tambah Lowongan untuk membuat yang pertama.</span></div>}{myJobs.map((job) => { const [tone, label] = job.moderation === "Menunggu" ? ["warning", "Menunggu moderasi"] : job.moderation === "Ditolak" ? ["danger", "Ditolak admin"] : ["success", "Aktif"]; return <div className="company-job-card" key={job.id}><div><strong>{job.title}</strong><span>{job.location} · {job.salary}</span></div><span className={`status-pill ${tone}`}>{label}</span>{tone === "success" ? <Link className="button button-outline button-small" href={`/lowongan/${job.id}`}>Lihat</Link> : <span />}</div>; })}</div></>}
      {active === "Status Seleksi" && <><div className="dashboard-title-row"><div><h1>Status Seleksi</h1><p>Ringkasan tahapan seleksi kandidat.</p></div></div><div className="status-summary-grid">{statusOptions.slice(0,4).map((status) => <div className="summary-card" key={status}><span>{status}</span><strong>{rows.filter((row) => row.status === status).length}</strong></div>)}</div><div className="applicant-table-wrap"><table className="applicant-table"><thead><tr><th>Pelamar</th><th>Posisi</th><th>Status</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><strong>{row.name}</strong><small>{row.email}</small></td><td>{row.title}</td><td>{row.status}</td></tr>)}</tbody></table></div></>}
      {toast && <div className="toast"><Icon name="check" size={17}/>{toast}</div>}
      {cvViewer && <div className="modal-backdrop" onClick={() => setCvViewer(null)}><div className={`cv-modal ${isStored ? "cv-modal-wide" : ""}`} onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setCvViewer(null)}><Icon name="close"/></button>{isStored ? <><h2>CV {cvViewer.name}</h2><p>{cvViewer.email}</p>{cvViewer.hasCv ? <iframe className="cv-frame" src={`/api/applications/${cvViewer.id}/cv`} title={`CV ${cvViewer.name}`} /> : <div className="cv-placeholder"><strong>Belum ada file CV</strong><span>Pelamar ini belum mengunggah CV PDF.</span></div>}</> : <><div className="cv-modal-icon"><Icon name="file" size={28}/></div><h2>CV {cvViewer.name}</h2><p>{cvViewer.email}</p><div className="cv-placeholder"><strong>Curriculum Vitae</strong><span>{cvViewer.name}</span><span>Pengalaman dan riwayat pendidikan kandidat</span><small>Pratinjau CV contoh untuk demonstrasi antarmuka.</small></div></>}<button className="button button-primary modal-full" onClick={() => setCvViewer(null)}>Tutup</button></div></div>}
      {showJobForm && <JobFormModal onClose={() => setShowJobForm(false)} onCreated={onJobCreated} />}
    </DashboardShell>
  );
}
