import { query } from "./db";

const rupiah = (value) => `Rp${Number(value).toLocaleString("id-ID")}`;
export const formatDate = (value) => new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export function relativeTime(value) {
  const minutes = Math.floor(Math.max(0, Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit yang lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam yang lalu`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days} hari yang lalu` : formatDate(value);
}

export function formatSalary(min, max) {
  if (min != null && max != null) return `${rupiah(min)} – ${rupiah(max)}`;
  if (min != null) return `Mulai ${rupiah(min)}`;
  if (max != null) return `Hingga ${rupiah(max)}`;
  return "Sesuai kesepakatan";
}

const JOB_SELECT = `SELECT j.id, j.title, j.location, j.job_type, j.salary_min, j.salary_max, j.description, j.requirements,
  j.deadline, j.status, j.moderation_status, j.created_at, c.id AS company_id, c.name AS company_name, c.logo_url,
  k.name AS category_name
  FROM jobs j JOIN companies c ON c.id = j.company_id LEFT JOIN categories k ON k.id = j.category_id`;
const PUBLIC_FILTER = `j.status = 'Buka' AND j.moderation_status = 'Disetujui' AND c.status <> 'Ditangguhkan'
  AND (j.deadline IS NULL OR j.deadline >= CURRENT_DATE)`;

// Bentuk data sama dengan demo-data.js supaya tampilan yang ada tidak perlu diubah.
export function mapJob(row) {
  return {
    id: String(row.id),
    title: row.title,
    company: row.company_name,
    companyId: String(row.company_id),
    location: row.location,
    type: row.job_type,
    salary: formatSalary(row.salary_min, row.salary_max),
    category: row.category_name || "Lainnya",
    logo: row.logo_url || "/logokk.jpeg",
    description: row.description || "",
    posted: relativeTime(row.created_at),
    date: formatDate(row.created_at),
    requirements: row.requirements || [],
    status: row.moderation_status, // untuk panel admin: Menunggu / Disetujui / Ditolak
    moderation: row.moderation_status,
  };
}

export async function listPublicJobs() {
  const result = await query(`${JOB_SELECT} WHERE ${PUBLIC_FILTER} ORDER BY j.created_at DESC, j.id DESC`);
  return result.rows.map(mapJob);
}

export async function getPublicJob(id) {
  if (!/^\d+$/.test(String(id))) return null;
  const result = await query(`${JOB_SELECT} WHERE j.id = $1 AND ${PUBLIC_FILTER}`, [id]);
  return result.rows[0] ? mapJob(result.rows[0]) : null;
}

export async function getJobById(id) {
  const result = await query(`${JOB_SELECT} WHERE j.id = $1`, [id]);
  return result.rows[0] ? mapJob(result.rows[0]) : null;
}

export async function listManagedJobs(user) {
  const result = user.role === "admin"
    ? await query(`${JOB_SELECT} ORDER BY j.created_at DESC, j.id DESC`)
    : await query(`${JOB_SELECT} WHERE c.owner_id = $1 ORDER BY j.created_at DESC, j.id DESC`, [user.id]);
  return result.rows.map(mapJob);
}

// ---------- Tambah lowongan ----------
export class InputError extends Error {}
const JOB_TYPES = ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT", "FREELANCE"];
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

function money(value) {
  if (value === "" || value == null) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 10_000_000_000) throw new InputError("Gaji harus berupa angka bulat positif.");
  return number;
}

export function parseJobInput(body) {
  const title = text(body.title, 200);
  if (title.length < 3) throw new InputError("Judul lowongan minimal 3 karakter.");
  const location = text(body.location, 100);
  if (location.length < 2) throw new InputError("Lokasi wajib diisi.");
  if (!JOB_TYPES.includes(body.jobType)) throw new InputError("Tipe pekerjaan tidak valid.");
  const description = text(body.description, 4000);
  if (description.length < 10) throw new InputError("Deskripsi minimal 10 karakter.");

  const salaryMin = money(body.salaryMin);
  const salaryMax = money(body.salaryMax);
  if (salaryMin != null && salaryMax != null && salaryMax < salaryMin) throw new InputError("Gaji maksimal harus lebih besar dari gaji minimal.");

  let deadline = null;
  if (body.deadline) {
    if (typeof body.deadline !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.deadline) || Number.isNaN(Date.parse(body.deadline))) throw new InputError("Format batas lamaran tidak valid.");
    if (body.deadline < new Date().toISOString().slice(0, 10)) throw new InputError("Batas lamaran tidak boleh di masa lalu.");
    deadline = body.deadline;
  }

  const requirements = String(typeof body.requirements === "string" ? body.requirements : "")
    .split("\n").map((line) => line.trim().slice(0, 200)).filter(Boolean).slice(0, 10);

  return { title, location, jobType: body.jobType, description, salaryMin, salaryMax, deadline, requirements, category: text(body.category, 100) || null };
}

// Perusahaan yang baru mendaftar otomatis dibuatkan profil (status Menunggu verifikasi admin).
export async function ensureCompany(user) {
  const find = async () => (await query("SELECT id FROM companies WHERE owner_id = $1", [user.id])).rows[0]?.id;
  const existing = await find();
  if (existing) return existing;
  for (const name of [user.name, `${user.name} (${user.id})`]) {
    try {
      const result = await query("INSERT INTO companies (owner_id, name, status) VALUES ($1, $2, 'Menunggu') RETURNING id", [user.id, name]);
      return result.rows[0].id;
    } catch (error) {
      if (error.code !== "23505") throw error;
      const again = await find();
      if (again) return again;
    }
  }
  throw new Error("Tidak dapat membuat profil perusahaan.");
}

export async function insertJob(companyId, input, moderation) {
  let categoryId = null;
  if (input.category) {
    const category = await query("INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id", [input.category]);
    categoryId = category.rows[0].id;
  }
  const result = await query(
    `INSERT INTO jobs (company_id, category_id, title, location, job_type, salary_min, salary_max, description, requirements, deadline, status, moderation_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'Buka', $11) RETURNING id`,
    [companyId, categoryId, input.title, input.location, input.jobType, input.salaryMin, input.salaryMax, input.description, input.requirements, input.deadline, moderation],
  );
  return getJobById(result.rows[0].id);
}
