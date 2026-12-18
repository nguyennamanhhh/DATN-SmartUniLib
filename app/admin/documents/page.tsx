import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminDocumentsClient } from "@/components/v2/admin-documents-client";

type Props = {
  searchParams: Promise<{
    status?: string;
  }>;
};

const ALLOWED_FILTERS = [
  "ALL",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "UNDER_REVIEW",
  "REMOVED",
];

export default async function AdminDocumentsPage({ searchParams }: Props) {
  await requireRole(["ADMIN", "LIBRARIAN"]);

  const params = await searchParams;
  const initialFilter =
    params.status && ALLOWED_FILTERS.includes(params.status)
      ? params.status
      : "ALL";

  const documents = await prisma.document.findMany({
    include: {
      uploader: {
        select: {
          fullName: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const serialized = documents.map((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    subjectCode: d.subjectCode,
    subjectName: d.subjectName,
    fileName: d.fileName,
    fileSize: d.fileSize,
    status: d.status,
    copyrightType: d.copyrightType,
    sourceUrl: d.sourceUrl,
    permissionProofUrl: d.permissionProofUrl,
    rejectionReason: d.rejectionReason,
    createdAt: d.createdAt.toISOString(),
    uploaderName: d.uploader.fullName || d.uploader.email,
    uploaderEmail: d.uploader.email,
  }));

  return (
    <AdminDocumentsClient
      documents={serialized}
      initialFilter={initialFilter}
    />
  );
}
