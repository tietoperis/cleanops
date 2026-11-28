import { EmployeeDetailView } from "@/components/features/employee-detail-view";

export default async function EmployeeDetailPage({ params }: PageProps<"/tyontekijat/[id]">) {
  const { id } = await params;
  return <EmployeeDetailView id={id} />;
}
