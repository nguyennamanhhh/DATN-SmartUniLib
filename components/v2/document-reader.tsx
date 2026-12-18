"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Loader2,
  Maximize2,
  Minimize2,
} from "lucide-react";

import { DynamicBookCover } from "@/components/v2/book-cover";
import { ModalDialog } from "@/components/v2/modal-dialog";
import { useToast } from "@/components/v2/toast-provider";
import {
  formatCopyrightType,
  formatFileSize,
  formatVietnamShortDate,
  getDocumentCategory,
} from "@/lib/ui-helpers";

export type ReaderDocument = {
  id: string;
  title: string;
  description: string | null;
  subjectCode: string;
  subjectName: string;
  fileName: string | null;
  fileSize: number | null;
  copyrightType: string;
  sourceUrl: string | null;
  createdAt: string;
  uploaderName: string;
};

export type RelatedDocument = {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  fileSize: number | null;
  createdAt: string;
};

type DocumentReaderProps = {
  document: ReaderDocument;
  relatedDocuments: RelatedDocument[];
};

export function DocumentReader({
  document: doc,
  relatedDocuments,
}: DocumentReaderProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const viewerRef = useRef<HTMLElement | null>(null);

  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wideFallback, setWideFallback] = useState(false);

  // Report modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reportError, setReportError] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  const downloadUrl = `/api/documents/${encodeURIComponent(doc.id)}/download`;
  const category = getDocumentCategory(doc.title);

  useEffect(() => {
    function handleFsChange() {
      setIsFullscreen(Boolean(window.document.fullscreenElement));
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setWideFallback(false);
      }
    }
    window.document.addEventListener("fullscreenchange", handleFsChange);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.document.removeEventListener("fullscreenchange", handleFsChange);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  async function toggleFullscreen() {
    if (window.document.fullscreenElement) {
      await window.document.exitFullscreen().catch(() => {});
      return;
    }
    if (wideFallback) {
      setWideFallback(false);
      return;
    }
    if (viewerRef.current?.requestFullscreen) {
      try {
        await viewerRef.current.requestFullscreen();
      } catch {
        setWideFallback(true);
      }
    } else {
      setWideFallback(true);
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (submittingReport) return;

    const trimmed = reason.trim();
    if (trimmed.length < 10) {
      setReportError("Nội dung khiếu nại phải có ít nhất 10 ký tự.");
      return;
    }
    if (trimmed.length > 2000) {
      setReportError("Nội dung khiếu nại không được vượt quá 2000 ký tự.");
      return;
    }

    try {
      setSubmittingReport(true);
      setReportError("");

      const response = await fetch(
        `/api/documents/${encodeURIComponent(doc.id)}/complaints`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: trimmed }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Không thể gửi khiếu nại");
      }

      setReportOpen(false);
      setReason("");
      showToast(
        "Đã tiếp nhận khiếu nại. Tài liệu được tạm ngừng phân phối để xem xét.",
      );
      router.replace("/documents");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra";
      setReportError(msg);
    } finally {
      setSubmittingReport(false);
    }
  }

  const expanded = isFullscreen || wideFallback;

  return (
    <div>
      {/* Breadcrumb Trail */}
      <nav className="trail" aria-label="Đường dẫn tài liệu">
        <Link href="/documents">Thư viện số</Link>
        <ChevronRight className="h-4 w-4" />
        <Link href={`/documents?subject=${encodeURIComponent(doc.subjectCode)}`}>
          {doc.subjectName}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span>{doc.subjectCode}</span>
      </nav>

      {/* Main 2-Column Reader Layout */}
      <div className="reading">
        <section
          ref={viewerRef}
          className={`viewer panel ${wideFallback ? "wide" : ""}`}
          aria-label="Trình đọc tài liệu PDF"
        >
          <div className="rbar">
            <div className="rbar-group min-w-0">
              <FileText className="h-[18px] w-[18px] shrink-0 text-[var(--accent)]" />
              <span className="truncate font-semibold">
                {doc.fileName || `${doc.subjectCode}.pdf`}
              </span>
            </div>

            <div className="rbar-group shrink-0">
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rbar-btn"
                title="Mở PDF trong tab mới"
              >
                <ExternalLink className="h-4 w-4" />
                <span className="hidden sm:inline">Tab mới</span>
              </a>

              <a
                href={downloadUrl}
                download={doc.fileName || undefined}
                className="rbar-btn"
                title="Tải xuống PDF"
              >
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Tải PDF</span>
              </a>

              <button
                type="button"
                onClick={toggleFullscreen}
                title={expanded ? "Thu nhỏ trình đọc" : "Toàn màn hình"}
                aria-label={expanded ? "Thu nhỏ trình đọc" : "Toàn màn hình"}
              >
                {expanded ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="rbody">
            {!iframeLoaded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--bg)] text-[var(--muted)]">
                <Loader2 className="h-7 w-7 animate-spin text-[var(--accent)]" />
                <span className="text-sm font-medium">
                  Đang tải trình đọc tài liệu PDF...
                </span>
              </div>
            )}
            <iframe
              src={downloadUrl}
              title={`Trình đọc PDF: ${doc.title}`}
              onLoad={() => setIframeLoaded(true)}
            />
          </div>

          <div className="progressline">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ad-green)]">
              <BadgeCheck className="h-4 w-4" />
              Tài liệu đã được kiểm duyệt
            </span>
            <small>
              PDF · {formatFileSize(doc.fileSize)}
            </small>
          </div>
        </section>

        {/* Right Overview Sidebar */}
        <aside className="panel overview">
          <DynamicBookCover
            title={doc.title}
            subjectCode={doc.subjectCode}
            subjectName={doc.subjectName}
            variant="reader"
          />

          <div className="inset">
            <small>
              {category} · {doc.subjectCode}
            </small>
            <h1>{doc.title}</h1>

            <ul className="details-list">
              <li>
                <span>Môn học</span>
                <strong>{doc.subjectName}</strong>
              </li>
              <li>
                <span>Người đăng</span>
                <strong>{doc.uploaderName}</strong>
              </li>
              <li>
                <span>Ngày đăng</span>
                <strong>{formatVietnamShortDate(doc.createdAt)}</strong>
              </li>
              <li>
                <span>Định dạng</span>
                <strong>PDF · {formatFileSize(doc.fileSize)}</strong>
              </li>
              <li>
                <span>Bản quyền</span>
                <strong>{formatCopyrightType(doc.copyrightType)}</strong>
              </li>
            </ul>

            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
            >
              <Download className="h-4 w-4" />
              Tải tài liệu PDF
            </a>

            <button
              type="button"
              className="btn secondary"
              onClick={toggleFullscreen}
            >
              <Maximize2 className="h-4 w-4" />
              Đọc toàn màn hình
            </button>

            <button
              type="button"
              className="issue"
              onClick={() => {
                setReportError("");
                setReportOpen(true);
              }}
            >
              <Flag className="h-4 w-4" />
              Báo cáo vi phạm bản quyền
            </button>
          </div>
        </aside>
      </div>

      {/* Description Card */}
      <section className="panel descbox">
        <h2>Mô tả tài liệu</h2>
        <p>
          {doc.description ||
            "Tài liệu học tập đã được kiểm duyệt bản quyền và lưu hành trong thư viện số SmartUniLib."}
        </p>
        {doc.sourceUrl && (
          <p className="mt-3 text-sm">
            <strong className="text-[var(--text)]">Nguồn tham khảo: </strong>
            <a
              href={doc.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--accent)] hover:underline break-all"
            >
              {doc.sourceUrl}
            </a>
          </p>
        )}
      </section>

      {/* Related Documents */}
      {relatedDocuments.length > 0 && (
        <section className="related">
          <h2>Tài liệu cùng môn học</h2>
          <div className="libitems list">
            {relatedDocuments.map((item) => (
              <article key={item.id} className="entry">
                <Link
                  href={`/documents/${item.id}`}
                  aria-label={`Xem ${item.title}`}
                  className="jacket-link"
                >
                  <DynamicBookCover
                    title={item.title}
                    subjectCode={item.subjectCode}
                    subjectName={item.subjectName}
                    variant="library"
                  />
                </Link>

                <div className="descr">
                  <small>{item.subjectName}</small>
                  <Link href={`/documents/${item.id}`}>{item.title}</Link>
                </div>

                <div className="attr">
                  <span>PDF</span> · {formatFileSize(item.fileSize)}
                </div>

                <a
                  href={`/api/documents/${encodeURIComponent(item.id)}/download`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="getfile"
                  aria-label={`Tải ${item.title}`}
                >
                  <Download className="h-[18px] w-[18px]" />
                </a>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Report Violation Modal */}
      <ModalDialog
        open={reportOpen}
        onClose={() => !submittingReport && setReportOpen(false)}
        disableClose={submittingReport}
        title="Báo cáo vi phạm bản quyền"
        subtitle={doc.title}
        footer={
          <>
            <button
              type="button"
              className="btn secondary"
              disabled={submittingReport}
              onClick={() => setReportOpen(false)}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              form="doc-report-form"
              className="btn danger"
              disabled={submittingReport}
            >
              {submittingReport ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang gửi...
                </>
              ) : (
                "Gửi khiếu nại"
              )}
            </button>
          </>
        }
      >
        <form
          id="doc-report-form"
          onSubmit={handleSubmitReport}
          className="space-y-3"
        >
          <div className="up-field">
            <label htmlFor="complaint-reason">
              Lý do báo cáo <span>*</span>
            </label>
            <textarea
              id="complaint-reason"
              className="ad-textarea"
              rows={5}
              minLength={10}
              maxLength={2000}
              required
              disabled={submittingReport}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setReportError("");
              }}
              placeholder="Mô tả chi tiết vấn đề bản quyền hoặc quyền sử dụng (tối thiểu 10 ký tự)..."
            />
            <div className="up-field-meta">
              <span>Tối thiểu 10 ký tự</span>
              <small>{reason.length}/2000</small>
            </div>
          </div>

          {reportError && (
            <p className="up-error" role="alert">
              {reportError}
            </p>
          )}

          <div className="info-box">
            <span>
              Sau khi gửi khiếu nại, tài liệu sẽ tạm thời chuyển sang trạng thái
              xem xét (UNDER_REVIEW) cho đến khi thủ thư xác minh.
            </span>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
