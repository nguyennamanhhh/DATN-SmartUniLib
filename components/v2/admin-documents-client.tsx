"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  FileText,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";

import { ModalDialog } from "@/components/v2/modal-dialog";
import { useToast } from "@/components/v2/toast-provider";
import { StatusBadge } from "@/components/status-badge";
import {
  formatCopyrightType,
  formatFileSize,
  formatVietnamDateTime,
  formatVietnamShortDate,
  getInitials,
  normalizeVietnamese,
} from "@/lib/ui-helpers";

export type AdminDocumentRow = {
  id: string;
  title: string;
  description: string | null;
  subjectCode: string;
  subjectName: string;
  fileName: string | null;
  fileSize: number | null;
  status: string;
  copyrightType: string;
  sourceUrl: string | null;
  permissionProofUrl: string | null;
  rejectionReason: string | null;
  createdAt: string;
  uploaderName: string;
  uploaderEmail: string;
};

type AdminDocumentsClientProps = {
  documents: AdminDocumentRow[];
  initialFilter?: string;
};

const PAGE_SIZE = 7;

export function AdminDocumentsClient({
  documents,
  initialFilter = "ALL",
}: AdminDocumentsClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [filter, setFilter] = useState(initialFilter || "ALL");
  const [subject, setSubject] = useState("ALL");
  const [sort, setSort] = useState<"new" | "old" | "az">("new");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [selectedDoc, setSelectedDoc] = useState<AdminDocumentRow | null>(null);
  const [reviewMode, setReviewMode] = useState<"APPROVE" | "REJECT" | null>(
    null,
  );
  const [rejectionReason, setRejectionReason] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      ALL: documents.length,
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      UNDER_REVIEW: 0,
      REMOVED: 0,
    };
    for (const d of documents) {
      map[d.status] = (map[d.status] || 0) + 1;
    }
    return map;
  }, [documents]);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    for (const d of documents) set.add(d.subjectName);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [documents]);

  const tabs = useMemo(() => {
    const base = [
      { key: "ALL", label: "Tất cả" },
      { key: "PENDING", label: "Chờ duyệt" },
      { key: "APPROVED", label: "Đã duyệt" },
      { key: "REJECTED", label: "Từ chối" },
    ];
    if (counts.UNDER_REVIEW > 0) {
      base.push({ key: "UNDER_REVIEW", label: "Đang xem xét" });
    }
    if (counts.REMOVED > 0) {
      base.push({ key: "REMOVED", label: "Đã gỡ bỏ" });
    }
    return base;
  }, [counts]);

  const filtered = useMemo(() => {
    const q = normalizeVietnamese(query);
    const list = documents.filter((d) => {
      if (filter !== "ALL" && d.status !== filter) return false;
      if (subject !== "ALL" && d.subjectName !== subject) return false;
      if (q) {
        const hay = normalizeVietnamese(
          `${d.title} ${d.subjectCode} ${d.subjectName} ${d.uploaderName} ${d.uploaderEmail}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "az") return a.title.localeCompare(b.title, "vi");
      if (sort === "old") return a.createdAt.localeCompare(b.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [documents, filter, subject, sort, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  function resetFilters() {
    setFilter("ALL");
    setSubject("ALL");
    setSort("new");
    setQuery("");
    setPage(1);
  }

  async function handleCommitReview() {
    if (!selectedDoc || !reviewMode || submitting) return;

    if (reviewMode === "REJECT") {
      const trimmed = rejectionReason.trim();
      if (!trimmed || trimmed.length > 2000) {
        setReviewError("Vui lòng nhập lý do từ chối (tối đa 2000 ký tự).");
        return;
      }
    }

    try {
      setSubmitting(true);
      setReviewError("");

      const response = await fetch(
        `/api/admin/documents/${encodeURIComponent(selectedDoc.id)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: reviewMode,
            rejectionReason:
              reviewMode === "REJECT" ? rejectionReason.trim() : undefined,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể xử lý tài liệu");
      }

      showToast(
        reviewMode === "APPROVE"
          ? "Đã phê duyệt tài liệu thành công."
          : "Đã từ chối tài liệu.",
      );
      setReviewMode(null);
      setSelectedDoc(null);
      setRejectionReason("");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra";
      setReviewError(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="ad-page-heading">
        <div>
          <h1>Quản lý tài liệu</h1>
          <p>
            Xét duyệt tài liệu do sinh viên đóng góp, xác minh bản quyền và quản
            lý kho học liệu số.
          </p>
        </div>
        <button
          type="button"
          className="ad-btn secondary"
          onClick={() => {
            router.refresh();
            showToast("Đã làm mới danh sách tài liệu.");
          }}
        >
          <RefreshCw className="h-4 w-4" />
          Làm mới
        </button>
      </section>

      {/* 3 KPI Stat Cards */}
      <div className="ad-stat-grid ad-stat-trio">
        <button
          type="button"
          className="ad-stat panel"
          onClick={() => {
            setFilter("PENDING");
            setPage(1);
          }}
        >
          <span className="ad-stat-icon ad-amber">
            <Clock3 className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Chờ duyệt</span>
            <strong>{counts.PENDING}</strong>
            <small>Cần kiểm tra bản quyền</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          type="button"
          className="ad-stat panel"
          onClick={() => {
            setFilter("APPROVED");
            setPage(1);
          }}
        >
          <span className="ad-stat-icon ad-green">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Đã duyệt</span>
            <strong>{counts.APPROVED}</strong>
            <small>Đang hiển thị trên thư viện</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          type="button"
          className="ad-stat panel"
          onClick={() => {
            setFilter("REJECTED");
            setPage(1);
          }}
        >
          <span className="ad-stat-icon ad-red">
            <XCircle className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Đã từ chối</span>
            <strong>{counts.REJECTED}</strong>
            <small>Không được công bố</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>
      </div>

      {/* Main List Panel */}
      <section className="panel ad-list-panel">
        <div className="ad-section-head">
          <div>
            <h2>Danh sách tài liệu</h2>
            <p>{documents.length} tài liệu trong hệ thống</p>
          </div>
        </div>

        <div className="ad-tabs" aria-label="Lọc theo trạng thái">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              className={filter === t.key ? "selected" : ""}
              aria-pressed={filter === t.key}
              onClick={() => {
                setFilter(t.key);
                setPage(1);
              }}
            >
              {t.label} <span>{counts[t.key] || 0}</span>
            </button>
          ))}
        </div>

        <div className="ad-filter-bar">
          <label className="ad-search">
            <Search className="h-4 w-4 shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tên tài liệu, mã môn, người đăng..."
              aria-label="Tìm tài liệu"
            />
          </label>

          <label className="ad-select">
            <select
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setPage(1);
              }}
              aria-label="Lọc theo môn học"
            >
              <option value="ALL">Tất cả môn học</option>
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>

          <label className="ad-select">
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as "new" | "old" | "az");
                setPage(1);
              }}
              aria-label="Sắp xếp"
            >
              <option value="new">Mới nhất</option>
              <option value="old">Cũ nhất</option>
              <option value="az">Tên A–Z</option>
            </select>
            <ChevronDown />
          </label>
        </div>

        {visible.length === 0 ? (
          <div className="empty-state py-12">
            <Filter className="h-9 w-9 text-[var(--accent)]" />
            <h3>Không có tài liệu phù hợp</h3>
            <button
              type="button"
              className="ad-btn secondary"
              onClick={resetFilters}
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <>
            <div className="ad-table-scroll">
              <table className="ad-table">
                <thead>
                  <tr>
                    <th scope="col">Tài liệu</th>
                    <th scope="col">Người đăng</th>
                    <th scope="col">Ngày gửi</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((doc, idx) => (
                    <tr key={doc.id}>
                      <td>
                        <div className="ad-doc-cell">
                          <span className={`ad-file-icon tone-${idx % 4}`}>
                            <FileText className="h-[18px] w-[18px]" />
                            <small>PDF</small>
                          </span>
                          <span className="min-w-0">
                            <strong className="truncate">{doc.title}</strong>
                            <small>
                              {doc.subjectCode} · {doc.subjectName}
                            </small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="ad-person">
                          <span
                            className={`ad-person-avatar tone-${idx % 4}`}
                          >
                            {getInitials(doc.uploaderName)}
                          </span>
                          <span className="truncate">{doc.uploaderName}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-[var(--muted)]">
                        {formatVietnamShortDate(doc.createdAt)}
                      </td>
                      <td>
                        <StatusBadge status={doc.status} />
                      </td>
                      <td>
                        <div className="ad-actions">
                          <button
                            type="button"
                            className={`ad-btn ${
                              doc.status === "PENDING" ? "primary" : "secondary"
                            }`}
                            onClick={() => {
                              setSelectedDoc(doc);
                              setReviewMode(null);
                              setReviewError("");
                              setRejectionReason("");
                            }}
                          >
                            {doc.status === "PENDING" ? "Xét duyệt" : "Chi tiết"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ad-pager">
              <span>
                Hiển thị {start + 1}–{Math.min(start + PAGE_SIZE, filtered.length)}{" "}
                / {filtered.length} kết quả
              </span>
              <div>
                <button
                  type="button"
                  className="ad-btn secondary icon-only"
                  aria-label="Trang trước"
                  disabled={safePage === 1}
                  onClick={() => setPage(safePage - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span>
                  Trang {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  className="ad-btn secondary icon-only"
                  aria-label="Trang sau"
                  disabled={safePage === totalPages}
                  onClick={() => setPage(safePage + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Quick Detail & Review Modal */}
      <ModalDialog
        open={Boolean(selectedDoc)}
        onClose={() => {
          if (!submitting) {
            setSelectedDoc(null);
            setReviewMode(null);
          }
        }}
        disableClose={submitting}
        wide
        title={
          reviewMode === "APPROVE"
            ? "Xác nhận phê duyệt tài liệu?"
            : reviewMode === "REJECT"
              ? "Từ chối tài liệu?"
              : "Chi tiết kiểm duyệt tài liệu"
        }
        subtitle={
          reviewMode ? selectedDoc?.title : "Kiểm tra thông tin & bản quyền trước khi xử lý"
        }
        footer={
          selectedDoc &&
          (reviewMode ? (
            <>
              <button
                type="button"
                className="ad-btn secondary"
                disabled={submitting}
                onClick={() => {
                  setReviewMode(null);
                  setReviewError("");
                }}
              >
                Quay lại
              </button>
              <button
                type="button"
                className={`ad-btn ${
                  reviewMode === "APPROVE" ? "primary" : "danger"
                }`}
                disabled={submitting}
                onClick={handleCommitReview}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang xử lý...
                  </>
                ) : reviewMode === "APPROVE" ? (
                  "Xác nhận duyệt"
                ) : (
                  "Xác nhận từ chối"
                )}
              </button>
            </>
          ) : (
            <>
              <Link
                href={`/admin/documents/${selectedDoc.id}`}
                className="ad-btn secondary mr-auto"
              >
                <ExternalLink className="h-4 w-4" />
                Mở trang chi tiết
              </Link>
              <button
                type="button"
                className="ad-btn secondary"
                onClick={() => setSelectedDoc(null)}
              >
                Đóng
              </button>
              {selectedDoc.status === "PENDING" && (
                <>
                  <button
                    type="button"
                    className="ad-btn danger"
                    onClick={() => {
                      setReviewMode("REJECT");
                      setReviewError("");
                    }}
                  >
                    Từ chối
                  </button>
                  <button
                    type="button"
                    className="ad-btn primary"
                    onClick={() => {
                      setReviewMode("APPROVE");
                      setReviewError("");
                    }}
                  >
                    <Check className="h-4 w-4" />
                    Duyệt tài liệu
                  </button>
                </>
              )}
            </>
          ))
        }
      >
        {selectedDoc && !reviewMode && (
          <>
            <div className="ad-detail-head">
              <div className="ad-doc-cell max-w-none">
                <span className="ad-file-icon tone-0">
                  <FileText className="h-[18px] w-[18px]" />
                  <small>PDF</small>
                </span>
                <span className="min-w-0">
                  <strong>{selectedDoc.title}</strong>
                  <small>
                    {selectedDoc.subjectCode} · {selectedDoc.subjectName}
                  </small>
                </span>
              </div>
              <StatusBadge status={selectedDoc.status} />
            </div>

            <dl className="ad-detail-grid">
              <div>
                <dt>Người đăng</dt>
                <dd>{selectedDoc.uploaderName}</dd>
              </div>
              <div>
                <dt>Ngày gửi</dt>
                <dd>{formatVietnamDateTime(selectedDoc.createdAt)}</dd>
              </div>
              <div>
                <dt>Loại bản quyền</dt>
                <dd>{formatCopyrightType(selectedDoc.copyrightType)}</dd>
              </div>
              <div>
                <dt>Tệp PDF</dt>
                <dd>
                  {selectedDoc.fileName || "PDF"} (
                  {formatFileSize(selectedDoc.fileSize)})
                </dd>
              </div>
            </dl>

            {(selectedDoc.sourceUrl || selectedDoc.permissionProofUrl) && (
              <div className="ad-notice">
                <div className="min-w-0 space-y-1">
                  <strong>Minh chứng / Nguồn tài liệu</strong>
                  {selectedDoc.sourceUrl && (
                    <p className="break-all">
                      Nguồn:{" "}
                      <a
                        href={selectedDoc.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        {selectedDoc.sourceUrl}
                      </a>
                    </p>
                  )}
                  {selectedDoc.permissionProofUrl && (
                    <p className="break-all">
                      Minh chứng:{" "}
                      <a
                        href={selectedDoc.permissionProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        {selectedDoc.permissionProofUrl}
                      </a>
                    </p>
                  )}
                </div>
              </div>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold">Mô tả tài liệu</h3>
              <p className="ad-detail-description">
                {selectedDoc.description || "Không có mô tả."}
              </p>
            </div>

            {selectedDoc.status !== "REMOVED" && (
              <div>
                <a
                  href={`/api/documents/${encodeURIComponent(selectedDoc.id)}/download`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ad-btn secondary"
                >
                  <FileText className="h-4 w-4" />
                  Mở tệp PDF để kiểm tra
                </a>
              </div>
            )}

            {selectedDoc.status === "REJECTED" &&
              selectedDoc.rejectionReason && (
                <div className="ad-notice ad-red">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <div>
                    <strong>Lý do từ chối</strong>
                    <p>{selectedDoc.rejectionReason}</p>
                  </div>
                </div>
              )}
          </>
        )}

        {selectedDoc && reviewMode === "APPROVE" && (
          <>
            <div className="ad-notice ad-green">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div>
                <strong>Xác nhận đã kiểm tra bản quyền</strong>
                <p>
                  Tài liệu sẽ chuyển sang trạng thái Đã duyệt (APPROVED), đánh
                  dấu đã xác minh bản quyền và xuất hiện ngay trên thư viện số.
                </p>
              </div>
            </div>
            {reviewError && (
              <p className="text-sm font-medium text-[var(--ad-red)]" role="alert">
                {reviewError}
              </p>
            )}
          </>
        )}

        {selectedDoc && reviewMode === "REJECT" && (
          <>
            <div className="ad-notice ad-red">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <div>
                <strong>Tài liệu sẽ bị từ chối</strong>
                <p>
                  Nhập lý do rõ ràng để sinh viên biết cần chỉnh sửa hoặc bổ sung
                  minh chứng bản quyền gì.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="ad-reject-reason"
                className="block text-sm font-semibold"
              >
                Lý do từ chối <span className="text-[var(--ad-red)]">*</span>
              </label>
              <textarea
                id="ad-reject-reason"
                className="ad-textarea"
                rows={4}
                maxLength={2000}
                required
                disabled={submitting}
                value={rejectionReason}
                onChange={(e) => {
                  setRejectionReason(e.target.value);
                  setReviewError("");
                }}
                placeholder="Nhập lý do từ chối tài liệu..."
              />
            </div>

            {reviewError && (
              <p className="text-sm font-medium text-[var(--ad-red)]" role="alert">
                {reviewError}
              </p>
            )}
          </>
        )}
      </ModalDialog>
    </>
  );
}
