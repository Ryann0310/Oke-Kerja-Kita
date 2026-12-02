import { notFound } from "next/navigation";
import JobDetailClient from "../../../components/JobDetailClient";
import { jobs } from "../../../lib/demo-data";
import { getPublicJob } from "../../../lib/jobs";

export default async function JobDetailPage({ params }) {
  const { id } = await params;
  let job = null;
  try {
    job = await getPublicJob(id); // lowongan dari database
  } catch (error) {
    console.error("Job lookup error:", error.message);
  }
  job = job || jobs.find((item) => item.id === id); // cadangan: data contoh
  if (!job) notFound();
  return <JobDetailClient job={job} />;
}
