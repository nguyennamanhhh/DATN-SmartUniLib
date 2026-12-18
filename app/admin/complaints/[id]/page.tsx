import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Info,
} from "lucide-react";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/status-badge";
import { ComplaintReviewActions } from "@/components/complaint-review-actions";
import { formatVietnamDateTime, getInitials } from "@/lib/ui-helpers";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export default async function AdminComplaintDetailPage({ params }: Props) {
  await requireRole(["ADMIN", "LIBRARIAN"]);

  const { id } = await params;

  const complaint = await prisma.documentComplaint.findUnique({
    where: { id },
    include: {
      document: {
        include: { uploader: true },
      },
      complainant: true,
      resolvedBy: true,
    },
  });

  if (!complaint) {
    notFound();
  }

  const reporterName =
    complaint.complainant?.fullName ||
    complaint.complainantName ||
    complaint.complainantEmail ||
    "Không xác định";
  const reporterEmail =
    complaint.complainant?.email || complaint.complainantEmail || "Không có";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <Link href="/admin/complaints" className="rv-back">
        <ArrowLeft className="h-4 w-4" />
        Quay lại danh sách khiếu nại
      </Link>

      <section className="panel p-6">
        <div className="ad-detail-head">
          <div className="ad-person">
            <span className="ad-person-avatar tone-2">
              {getInitials(reporterName)}
            </span>
            <div>
              <h1 className="text-xl font-bold">
                Khiếu nại #{complaint.id.slice(0, 8).toUpperCase()}
              </h1>
              <small className="ad-meta mt-0">
                Người gửi: {reporterName} ({reporterEmail}) ·{" "}
                {formatVietnamDateTime(complaint.createdAt)}
              </small>
            </div>
          </div>
          <StatusBadge status={complaint.status} context="complaint" />
        </div>

        <div className="mt-5">
          <h2 className="mb-2 text-sm font-semibold">Nội dung khiếu nại</h2>
          <p className="ad-detail-description">{complaint.reason}</p>
        </div>

        <div className="mt-5">
          <h2 className="mb-2 text-sm font-semibold">Tài liệu bị khiếu nại</h2>
          <div className="ad-related">
            <div className="ad-doc-cell flex-1">
              <span className="ad-file-icon tone-0">
                <FileText className="h-5 w-5" />
                <small>PDF</small>
              </span>
              <span className="min-w-0">
                <strong>{complaint.document.title}</strong>
                <small>
                  {complaint.document.subjectCode} ·{" "}
                  {complaint.document.subjectName} · Người tải:{" "}
                  {complaint.document.uploader.fullName ||
                    complaint.document.uploader.email}
                </small>
              </span>
            </div>
            <StatusBadge status={complaint.document.status} />
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {complaint.document.status !== "REMOVED" && (
              <a
                href={`/api/documents/${encodeURIComponent(complaint.document.id)}/download`}
                target="_blank"
                rel="noopener noreferrer"
                className="ad-btn primary"
              >
                <ExternalLink className="h-4 w-4" />
                Mở PDF kiểm tra
              </a>
            )}
            <Link
              href={`/admin/documents/${complaint.document.id}`}
              className="ad-btn secondary"
            >
              Xem chi tiết tài liệu
            </Link>
          </div>
        </div>
      </section>

      {complaint.status === "PENDING" && (
        <ComplaintReviewActions complaintId={complaint.id} />
      )}

      {complaint.status !== "PENDING" && (
        <section className="panel p-6">
          <div className="ad-notice">
            <Info className="h-5 w-5 shrink-0" />
            <div>
              <strong>Kết quả xử lý khiếu nại</strong>
              {complaint.resolutionNote && <p>{complaint.resolutionNote}</p>}
              <p className="mt-2 text-xs">
                Người xử lý:{" "}
                {complaint.resolvedBy?.fullName ||
                  complaint.resolvedBy?.email ||
                  "—"}{" "}
                {complaint.resolvedAt
                  ? `· Lúc ${formatVietnamDateTime(complaint.resolvedAt)}`
                  : ""}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
