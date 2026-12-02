"use client";

import { useEffect, useState } from "react";
import DashboardShell from "../../../components/DashboardShell";
import Icon from "../../../components/Icon";
import { applicantApplications as initialApplications } from "../../../lib/demo-data";

const steps = ["Dikirim", "Diproses", "Wawancara", "Diterima"];
const MAX_CV_SIZE = 4 * 1024 * 1024;
const formatSize = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const formatDate = (value) => new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

export default function ApplicantDashboard({ user }) {
  const [active, setActive] = useState("Status Seleksi");
  const [applications, setApplications] = useState(initialApplications);
  const [profileName, setProfileName] = useState(user.name);
  const [saved, setSaved] = useState(false);
  const [cv, setCv] = useState(null);
  const [cvBusy, setCvBusy] = useState(false);
  const [cvNotice, setCvNotice] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/cv")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (!cancelled && data) setCv(data.cv); })
      .catch(() => { /* CV belum dapat dimuat */ });
    return () => { cancelled = true; };
  }, []);

  const uploadCv = async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setCvNotice({ ok: false, text: "File harus berformat PDF." });
      return;
    }
    if (file.size > MAX_CV_SIZE) {
      setCvNotice({ ok: false, text: "Ukuran CV maksimal 4 MB." });
      return;
    }
    setCvBusy(true);
    setCvNotice(null);
    try {
      const body = new FormData();
      body.append("cv", file);
      const res = await fetch("/api/cv", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "CV gagal diunggah.");
      setCv(data.cv);
      setCvNotice({ ok: true, text: "CV berhasil disimpan." });
    } catch (error) {
      setCvNotice({ ok: false, text: error.message });
    } finally {
      setCvBusy(false);
    }
  };

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const savedApps = JSON.parse(localStorage.getItem("kerjakita-applications") || "[]");
        if (savedApps.length) setApplications((current) => [...current, ...savedApps]);
      } catch { /* gunakan data contoh */ }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const activeStep = (status) => Math.max(0, steps.indexOf(status));
  const menu = [
    { label: "Profil", icon: "user", onClick: () => setActive("Profil") },
    { label: "CV", icon: "file", onClick: () => setActive("CV") },
    { label: "Lamaran", icon: "list", onClick: () => setActive("Lamaran") },
    { label: "Status Seleksi", icon: "list", onClick: () => setActive("Status Seleksi") },
  ];

  return (
    <DashboardShell role="Pelamar" name={profileName} headerName={user.name} active={active} items={menu}>
      {active === "Status Seleksi" && <>
        <div className="dashboard-title-row"><div><h1>Status Seleksi</h1><p>Pantau perkembangan lamaran pekerjaan Anda.</p></div></div>
        <div className="selection-list">
          {applications.map((application, index) => {
            const status = steps.includes(application.status) ? application.status : "Dikirim";
            const step = activeStep(status);
            return <article className="selection-card" key={`${application.id}-${index}`}><div className="selection-card-head"><div><h2>{application.title}</h2><p>{application.company} · {application.updated || "diperbarui baru saja"}</p></div><span className={`status-pill ${status === "Diterima" ? "success" : "neutral"}`}>{status}</span></div><div className="progress-steps">{steps.map((label, i) => <div className={`progress-step ${i <= step ? "done" : ""}`} key={label}><div className="progress-line"/><span>{label}</span></div>)}</div></article>;
          })}
        </div>
      </>}
      {active === "Profil" && <div className="panel-card profile-form"><h1>Profil Saya</h1><p className="panel-subtitle">Lengkapi informasi diri untuk membantu perusahaan mengenal Anda.</p><label>Nama lengkap<input value={profileName} onChange={(e) => setProfileName(e.target.value)} /></label><label>Email<input defaultValue={user.email} readOnly /></label><label>Nomor telepon<input defaultValue="0812-3456-7890" /></label><label>Tentang saya<textarea defaultValue="Saya tertarik mengembangkan karier di bidang teknologi." /></label><button className="button button-primary" onClick={() => { setSaved(true); setTimeout(() => setSaved(false), 2500); }}>Simpan perubahan</button>{saved && <span className="inline-success"><Icon name="check" size={15}/> Profil berhasil disimpan (demo).</span>}</div>}
      {active === "CV" && <div className="panel-card"><h1>CV Saya</h1><p className="panel-subtitle">Kelola CV PDF atau gunakan data profil sebagai CV Form.</p><div className="cv-upload-box"><Icon name="file" size={30}/>{cv ? <><strong>{cv.fileName}</strong><span>{formatSize(cv.fileSize)} · diunggah {formatDate(cv.updatedAt)}</span><a className="button button-outline" href="/api/cv/download" target="_blank" rel="noopener noreferrer">Lihat CV</a></> : <><strong>Belum ada CV</strong><span>Unggah CV dalam format PDF, maksimal 4 MB.</span></>}<label className="button button-outline">{cvBusy ? "Mengunggah..." : cv ? "Ganti CV PDF" : "Unggah CV PDF"}<input type="file" accept="application/pdf" hidden disabled={cvBusy} onChange={uploadCv}/></label>{cvNotice && <small className={cvNotice.ok ? "inline-success" : "form-error"}>{cvNotice.text}</small>}</div></div>}
      {active === "Lamaran" && <div className="panel-card"><h1>Lamaran Saya</h1><p className="panel-subtitle">Daftar pekerjaan yang sudah Anda lamar.</p><div className="simple-table"><div className="simple-table-head"><span>Posisi</span><span>Perusahaan</span><span>Status</span></div>{applications.map((app, index) => <div className="simple-table-row" key={`${app.id}-${index}`}><strong>{app.title}</strong><span>{app.company}</span><span className="status-text">{app.status}</span></div>)}</div></div>}
    </DashboardShell>
  );
}
