import { JobDetailView } from "@/components/features/job-detail-view";

export default async function JobDetailPage({ params }: PageProps<"/keikat/[id]">) {
  const { id } = await params;
  return <JobDetailView id={id} />;
}
