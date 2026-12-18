import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LibraryBrowser } from "@/components/v2/library-browser";

type Props = {
  searchParams: Promise<{
    q?: string;
    subject?: string;
  }>;
};

export default async function DocumentsPage({ searchParams }: Props) {
  await requireUser();

  const params = await searchParams;
  const initialQuery = (params.q || "").trim().slice(0, 100);
  const initialSubject = (params.subject || "").trim() || "all";

  const documents = await prisma.document.findMany({
    where: {
      status: "APPROVED",
    },
    select: {
      id: true,
      title: true,
      description: true,
      subjectCode: true,
      subjectName: true,
      fileSize: true,
      createdAt: true,
      uploader: {
        select: {
          fullName: true,
          email: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const serialized = documents.map((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    subjectCode: d.subjectCode,
    subjectName: d.subjectName,
    fileSize: d.fileSize,
    createdAt: d.createdAt.toISOString(),
    uploaderName: d.uploader.fullName || d.uploader.email,
  }));

  return (
    <LibraryBrowser
      documents={serialized}
      initialQuery={initialQuery}
      initialSubject={initialSubject}
    />
  );
}
