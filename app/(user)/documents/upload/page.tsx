import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  DocumentUploadForm,
  type UploadPrefill,
} from "@/components/document-upload-form";

type Props = {
  searchParams: Promise<{
    retryId?: string;
  }>;
};

export default async function UploadDocumentPage({ searchParams }: Props) {
  const user = await requireUser();
  const params = await searchParams;
  const retryId = (params.retryId || "").trim();

  const [approvedCount, pendingCount, rejectedCount, recentUploads, retryDoc] =
    await Promise.all([
      prisma.document.count({
        where: { uploaderId: user.id, status: "APPROVED" },
      }),
      prisma.document.count({
        where: { uploaderId: user.id, status: "PENDING" },
      }),
      prisma.document.count({
        where: { uploaderId: user.id, status: "REJECTED" },
      }),
      prisma.document.findMany({
        where: { uploaderId: user.id },
        select: {
          id: true,
          title: true,
          subjectName: true,
          status: true,
        },
        orderBy: { createdAt: "desc" },
        take: 3,
      }),
      retryId
        ? prisma.document.findFirst({
            where: {
              id: retryId,
              uploaderId: user.id,
              status: "REJECTED",
            },
            select: {
              title: true,
              subjectCode: true,
              subjectName: true,
              description: true,
              copyrightType: true,
              sourceUrl: true,
              permissionProofUrl: true,
            },
          })
        : Promise.resolve(null),
    ]);

  const prefill: UploadPrefill | null = retryDoc
    ? {
        title: retryDoc.title,
        subjectCode: retryDoc.subjectCode,
        subjectName: retryDoc.subjectName,
        description: retryDoc.description || "",
        copyrightType: retryDoc.copyrightType,
        sourceUrl: retryDoc.sourceUrl || "",
        permissionProofUrl: retryDoc.permissionProofUrl || "",
      }
    : null;

  return (
    <DocumentUploadForm
      counts={{
        approved: approvedCount,
        pending: pendingCount,
        rejected: rejectedCount,
      }}
      recentUploads={recentUploads}
      prefill={prefill}
    />
  );
}
