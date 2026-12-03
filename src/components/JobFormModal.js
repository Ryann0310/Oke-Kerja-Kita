"use client";

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { categories, typeLabels } from "../lib/demo-data";

// Form tambah lowongan untuk perusahaan. Disimpan ke database lewat /api/jobs.
export default function JobFormModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    title: "", category: categories[0], location: "", jobType: "FULL_TIME",
    salaryMin: "", salaryMax: "", deadline: "", description: "", requirements: "",
  });
  const [categoryList, setCategoryList] = useState(categories);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Kategori mengikuti yang dikelola admin di database.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/categories")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.categories?.length) return;
        setCategoryList(data.categories);
        setForm((current) => (data.categories.includes(current.category) ? current : { ...current, category: data.categories[0] }));
      })
      .catch(() => { /* pakai daftar bawaan */ });
    return () => { cancelled = true; };
  }, []);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Lowongan gagal disimpan.");
      onCreated(data.job, data.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="apply-modal job-form" onSubmit={submit} onClick={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div><h2>Tambah Lowongan</h2><p>Tampil di beranda setelah disetujui admin.</p></div>
          <button type="button" className="modal-close" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="job-form-body">
          <label>Judul lowongan<input value={form.title} onChange={set("title")} maxLength={200} placeholder="Contoh: Frontend Developer" required /></label>
          <div className="job-form-row">
            <label>Kategori<select value={form.category} onChange={set("category")}>{categoryList.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Tipe<select value={form.jobType} onChange={set("jobType")}>{Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          </div>
          <div className="job-form-row">
            <label>Lokasi<input value={form.location} onChange={set("location")} maxLength={100} placeholder="Jakarta" required /></label>
            <label>Batas lamaran<input type="date" value={form.deadline} onChange={set("deadline")} /></label>
          </div>
          <div className="job-form-row">
            <label>Gaji minimal (Rp)<input type="number" min="0" value={form.salaryMin} onChange={set("salaryMin")} /></label>
            <label>Gaji maksimal (Rp)<input type="number" min="0" value={form.salaryMax} onChange={set("salaryMax")} /></label>
          </div>
          <label>Deskripsi<textarea value={form.description} onChange={set("description")} maxLength={4000} required /></label>
          <label>Kualifikasi (satu per baris)<textarea value={form.requirements} onChange={set("requirements")} placeholder={"Menguasai React\nMampu bekerja dalam tim"} /></label>
          {error && <p className="form-error job-form-error">{error}</p>}
        </div>
        <div className="modal-actions">
          <button type="button" className="button button-outline" onClick={onClose}>Batal</button>
          <button type="submit" className="button button-primary" disabled={busy}>{busy ? "Menyimpan..." : "Simpan Lowongan"}</button>
        </div>
      </form>
    </div>
  );
}
