import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MyDocumentsClient } from "@/components/v2/my-documents-client";

export default async function MyDocumentsPage() {
  const user = await requireUser();

  const documents = await prisma.document.findMany({
    where: { uploaderId: user.id },
    select: {
      id: true,
      title: true,
      description: true,
      subjectCode: true,
      subjectName: true,
      fileName: true,
      fileSize: true,
      status: true,
      copyrightType: true,
      rejectionReason: true,
      createdAt: true,
      updatedAt: true,
      auditLogs: {
        select: {
          id: true,
          action: true,
          reason: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const serialized = documents.map((d) => ({
    ...d,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
    auditLogs: d.auditLogs.map((log) => ({
      ...log,
      createdAt: log.createdAt.toISOString(),
    })),
  }));

  return <MyDocumentsClient documents={serialized} />;
}
