import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { DocumentReader } from "@/components/v2/document-reader";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export default async function DocumentDetailPage({ params }: Props) {
  await requireUser();

  const { id } = await params;

  const document = await prisma.document.findUnique({
    where: { id },
    include: {
      uploader: {
        select: {
          fullName: true,
          email: true,
        },
      },
    },
  });

  if (!document || document.status !== "APPROVED") {
    notFound();
  }

  const relatedRaw = await prisma.document.findMany({
    where: {
      status: "APPROVED",
      subjectCode: document.subjectCode,
      id: { not: document.id },
    },
    select: {
      id: true,
      title: true,
      subjectCode: true,
      subjectName: true,
      fileSize: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 4,
  });

  return (
    <DocumentReader
      document={{
        id: document.id,
        title: document.title,
        description: document.description,
        subjectCode: document.subjectCode,
        subjectName: document.subjectName,
        fileName: document.fileName,
        fileSize: document.fileSize,
        copyrightType: document.copyrightType,
        sourceUrl: document.sourceUrl,
        createdAt: document.createdAt.toISOString(),
        uploaderName: document.uploader.fullName || document.uploader.email,
      }}
      relatedDocuments={relatedRaw.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      }))}
    />
  );
}
