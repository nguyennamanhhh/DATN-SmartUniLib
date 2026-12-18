import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  FileText,
} from "lucide-react";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/status-badge";
import { DocumentReviewActions } from "@/components/document-review-actions";
import {
  formatCopyrightType,
  formatFileSize,
  formatVietnamDateTime,
} from "@/lib/ui-helpers";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export default async function AdminDocumentDetailPage({ params }: Props) {
  await requireRole(["ADMIN", "LIBRARIAN"]);

  const { id } = await params;

  const document = await prisma.document.findUnique({
    where: { id },
    include: { uploader: true },
  });

  if (!document) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <Link href="/admin/documents" className="rv-back">
        <ArrowLeft className="h-4 w-4" />
        Quay lại danh sách tài liệu
      </Link>

      <section className="panel p-6">
        <div className="ad-detail-head">
          <div className="ad-doc-cell max-w-none">
            <span className="ad-file-icon tone-0">
              <FileText className="h-5 w-5" />
              <small>PDF</small>
            </span>
            <span className="min-w-0">
              <h1 className="text-xl font-bold">{document.title}</h1>
              <small>
                {document.subjectCode} · {document.subjectName}
              </small>
            </span>
          </div>
          <StatusBadge status={document.status} />
        </div>

        <dl className="ad-detail-grid mt-5">
          <div>
            <dt>Người đăng</dt>
            <dd>{document.uploader.fullName || document.uploader.email}</dd>
          </div>
          <div>
            <dt>Email người đăng</dt>
            <dd>{document.uploader.email}</dd>
          </div>
          <div>
            <dt>Loại bản quyền</dt>
            <dd>{formatCopyrightType(document.copyrightType)}</dd>
          </div>
          <div>
            <dt>Ngày tải lên</dt>
            <dd>{formatVietnamDateTime(document.createdAt)}</dd>
          </div>
          <div>
            <dt>Tên tệp PDF</dt>
            <dd>{document.fileName || "Tài liệu PDF"}</dd>
          </div>
          <div>
            <dt>Dung lượng</dt>
            <dd>{formatFileSize(document.fileSize)}</dd>
          </div>
        </dl>

        <div className="mt-5">
          <h2 className="mb-2 text-sm font-semibold">Mô tả tài liệu</h2>
          <p className="ad-detail-description">
            {document.description || "Tài liệu không có mô tả."}
          </p>
        </div>

        {(document.sourceUrl || document.permissionProofUrl) && (
          <div className="ad-notice mt-5">
            <div className="min-w-0 space-y-1">
              <strong>Minh chứng bản quyền</strong>
              {document.sourceUrl && (
                <p className="break-all">
                  Nguồn:{" "}
                  <a
                    href={document.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    {document.sourceUrl}
                  </a>
                </p>
              )}
              {document.permissionProofUrl && (
                <p className="break-all">
                  Minh chứng tác giả:{" "}
                  <a
                    href={document.permissionProofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    {document.permissionProofUrl}
                  </a>
                </p>
              )}
            </div>
          </div>
        )}

        {document.status !== "REMOVED" && (
          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href={`/api/documents/${encodeURIComponent(document.id)}/download`}
              target="_blank"
              rel="noopener noreferrer"
              className="ad-btn primary"
            >
              <ExternalLink className="h-4 w-4" />
              Mở tệp PDF để kiểm duyệt
            </a>
          </div>
        )}
      </section>

      {document.status === "PENDING" && (
        <DocumentReviewActions documentId={document.id} />
      )}

      {document.status === "REJECTED" && document.rejectionReason && (
        <div className="ad-notice ad-red">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <strong>Lý do từ chối</strong>
            <p>{document.rejectionReason}</p>
          </div>
        </div>
      )}
    </div>
  );
}
