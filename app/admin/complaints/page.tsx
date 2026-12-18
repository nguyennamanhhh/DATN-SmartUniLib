import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminComplaintsClient } from "@/components/v2/admin-complaints-client";

type Props = {
  searchParams: Promise<{
    status?: string;
  }>;
};

const ALLOWED_FILTERS = ["ALL", "PENDING", "UPHELD", "REJECTED"];

export default async function AdminComplaintsPage({ searchParams }: Props) {
  await requireRole(["ADMIN", "LIBRARIAN"]);

  const params = await searchParams;
  const initialFilter =
    params.status && ALLOWED_FILTERS.includes(params.status)
      ? params.status
      : "ALL";

  const complaints = await prisma.documentComplaint.findMany({
    include: {
      document: {
        select: {
          id: true,
          title: true,
          subjectCode: true,
          subjectName: true,
          status: true,
        },
      },
      complainant: {
        select: {
          fullName: true,
          email: true,
        },
      },
      resolvedBy: {
        select: {
          fullName: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const serialized = complaints.map((c) => ({
    id: c.id,
    reason: c.reason,
    status: c.status,
    resolutionNote: c.resolutionNote,
    resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
    reporterName:
      c.complainant?.fullName ||
      c.complainantName ||
      c.complainantEmail ||
      "Không xác định",
    reporterEmail: c.complainant?.email || c.complainantEmail || null,
    resolverName: c.resolvedBy?.fullName || c.resolvedBy?.email || null,
    document: c.document,
  }));

  return (
    <AdminComplaintsClient
      complaints={serialized}
      initialFilter={initialFilter}
    />
  );
}
