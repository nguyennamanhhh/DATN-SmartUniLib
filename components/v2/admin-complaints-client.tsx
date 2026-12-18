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
  ExternalLink,
  FileText,
  Filter,
  Flag,
  Info,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { ModalDialog } from "@/components/v2/modal-dialog";
import { useToast } from "@/components/v2/toast-provider";
import { StatusBadge } from "@/components/status-badge";
import {
  formatVietnamDateTime,
  formatVietnamShortDate,
  getInitials,
  normalizeVietnamese,
} from "@/lib/ui-helpers";

export type AdminComplaintRow = {
  id: string;
  reason: string;
  status: string;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  reporterName: string;
  reporterEmail: string | null;
  resolverName: string | null;
  document: {
    id: string;
    title: string;
    subjectCode: string;
    subjectName: string;
    status: string;
  };
};

type AdminComplaintsClientProps = {
  complaints: AdminComplaintRow[];
  initialFilter?: string;
};

const PAGE_SIZE = 7;
const TABS = [
  { key: "ALL", label: "Tất cả" },
  { key: "PENDING", label: "Chờ xử lý" },
  { key: "UPHELD", label: "Hợp lệ" },
  { key: "REJECTED", label: "Bác bỏ" },
] as const;

export function AdminComplaintsClient({
  complaints,
  initialFilter = "ALL",
}: AdminComplaintsClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [filter, setFilter] = useState(initialFilter || "ALL");
  const [sort, setSort] = useState<"new" | "old">("new");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<AdminComplaintRow | null>(null);
  const [reviewAction, setReviewAction] = useState<"UPHOLD" | "REJECT" | null>(
    null,
  );
  const [resolutionNote, setResolutionNote] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      ALL: complaints.length,
      PENDING: 0,
      UPHELD: 0,
      REJECTED: 0,
    };
    for (const c of complaints) {
      map[c.status] = (map[c.status] || 0) + 1;
    }
    return map;
  }, [complaints]);

  const filtered = useMemo(() => {
    const q = normalizeVietnamese(query);
    const list = complaints.filter((c) => {
      if (filter !== "ALL" && c.status !== filter) return false;
      if (q) {
        const hay = normalizeVietnamese(
          `${c.id} ${c.reason} ${c.reporterName} ${c.document.title} ${c.document.subjectCode}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) =>
      sort === "old"
        ? a.createdAt.localeCompare(b.createdAt)
        : b.createdAt.localeCompare(a.createdAt),
    );
  }, [complaints, filter, sort, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  async function handleCommitComplaint() {
    if (!selected || !reviewAction || submitting) return;

    const trimmed = resolutionNote.trim();
    if (!trimmed) {
      setErrorMsg("Vui lòng nhập ghi chú kết quả xử lý khiếu nại.");
      return;
    }
    if (trimmed.length > 2000) {
      setErrorMsg("Ghi chú xử lý không được vượt quá 2000 ký tự.");
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg("");

      const response = await fetch(
        `/api/admin/complaints/${encodeURIComponent(selected.id)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: reviewAction,
            resolutionNote: trimmed,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể xử lý khiếu nại");
      }

      showToast(
        data.message ||
          (reviewAction === "UPHOLD"
            ? "Đã chấp nhận khiếu nại và gỡ tài liệu."
            : "Đã bác bỏ khiếu nại và khôi phục tài liệu."),
      );
      setSelected(null);
      setReviewAction(null);
      setResolutionNote("");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra";
      setErrorMsg(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="ad-page-heading">
        <div>
          <h1>Quản lý khiếu nại</h1>
          <p>
            Xác minh phản ánh bản quyền về tài liệu và quyết định gỡ bỏ hoặc
            khôi phục phân phối.
          </p>
        </div>
        <button
          type="button"
          className="ad-btn secondary"
          onClick={() => {
            router.refresh();
            showToast("Đã làm mới danh sách khiếu nại.");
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
            <Flag className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Chờ xử lý</span>
            <strong>{counts.PENDING}</strong>
            <small>Cần xác minh ngay</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          type="button"
          className="ad-stat panel"
          onClick={() => {
            setFilter("UPHELD");
            setPage(1);
          }}
        >
          <span className="ad-stat-icon ad-green">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Khiếu nại hợp lệ</span>
            <strong>{counts.UPHELD}</strong>
            <small>Đã gỡ bỏ tài liệu vi phạm</small>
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
          <span className="ad-stat-icon ad-gray">
            <XCircle className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Đã bác bỏ</span>
            <strong>{counts.REJECTED}</strong>
            <small>Đã khôi phục tài liệu</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>
      </div>

      {/* Main Complaints List Panel */}
      <section className="panel ad-list-panel">
        <div className="ad-section-head">
          <div>
            <h2>Danh sách khiếu nại bản quyền</h2>
            <p>{complaints.length} phản ánh đã ghi nhận</p>
          </div>
        </div>

        <div className="ad-tabs" aria-label="Lọc theo trạng thái khiếu nại">
          {TABS.map((t) => (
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
              placeholder="Tìm mã khiếu nại, tên tài liệu, lý do..."
              aria-label="Tìm khiếu nại"
            />
          </label>

          <label className="ad-select">
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as "new" | "old");
                setPage(1);
              }}
              aria-label="Sắp xếp khiếu nại"
            >
              <option value="new">Mới nhất</option>
              <option value="old">Cũ nhất</option>
            </select>
            <ChevronDown />
          </label>
        </div>

        {visible.length === 0 ? (
          <div className="empty-state py-12">
            <Filter className="h-9 w-9 text-[var(--accent)]" />
            <h3>Không có khiếu nại phù hợp</h3>
            <button
              type="button"
              className="ad-btn secondary"
              onClick={() => {
                setFilter("ALL");
                setQuery("");
                setSort("new");
                setPage(1);
              }}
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
                    <th scope="col">Mã / Ngày gửi</th>
                    <th scope="col">Tài liệu bị phản ánh</th>
                    <th scope="col">Nội dung phản ánh</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((c, idx) => (
                    <tr key={c.id}>
                      <td>
                        <strong className="font-mono text-xs text-[var(--accent)]">
                          #{c.id.slice(0, 8).toUpperCase()}
                        </strong>
                        <small className="ad-meta">
                          {formatVietnamShortDate(c.createdAt)}
                        </small>
                      </td>
                      <td>
                        <div className="ad-doc-cell">
                          <span className={`ad-file-icon tone-${idx % 4}`}>
                            <FileText className="h-[18px] w-[18px]" />
                            <small>PDF</small>
                          </span>
                          <span className="min-w-0">
                            <strong className="truncate">
                              {c.document.title}
                            </strong>
                            <small>
                              {c.document.subjectCode} · {c.document.subjectName}
                            </small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="ad-reason">{c.reason}</div>
                        <small className="ad-meta">{c.reporterName}</small>
                      </td>
                      <td>
                        <StatusBadge status={c.status} context="complaint" />
                      </td>
                      <td>
                        <div className="ad-actions">
                          <button
                            type="button"
                            className={`ad-btn ${
                              c.status === "PENDING" ? "primary" : "secondary"
                            }`}
                            onClick={() => {
                              setSelected(c);
                              setReviewAction(null);
                              setResolutionNote("");
                              setErrorMsg("");
                            }}
                          >
                            {c.status === "PENDING" ? "Xử lý" : "Chi tiết"}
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

      <div className="ad-notice">
        <ShieldCheck className="h-5 w-5 shrink-0" />
        <div>
          <strong>Quy trình xử lý Notice &amp; Takedown</strong>
          <p>
            Khi có khiếu nại, tài liệu tạm chuyển sang UNDER_REVIEW. Nếu xác
            nhận khiếu nại hợp lệ (UPHOLD), tài liệu sẽ bị gỡ bỏ (REMOVED). Nếu
            bác bỏ (REJECT), tài liệu được khôi phục về APPROVED.
          </p>
        </div>
      </div>

      {/* Complaint Detail & Review Modal */}
      <ModalDialog
        open={Boolean(selected)}
        onClose={() => {
          if (!submitting) {
            setSelected(null);
            setReviewAction(null);
          }
        }}
        disableClose={submitting}
        wide
        title={
          reviewAction === "UPHOLD"
            ? "Chấp nhận khiếu nại & gỡ tài liệu?"
            : reviewAction === "REJECT"
              ? "Bác bỏ khiếu nại & khôi phục tài liệu?"
              : "Chi tiết khiếu nại bản quyền"
        }
        subtitle={selected ? `Mã #${selected.id.slice(0, 8).toUpperCase()}` : undefined}
        footer={
          selected &&
          (reviewAction ? (
            <>
              <button
                type="button"
                className="ad-btn secondary"
                disabled={submitting}
                onClick={() => {
                  setReviewAction(null);
                  setErrorMsg("");
                }}
              >
                Quay lại
              </button>
              <button
                type="button"
                className={`ad-btn ${
                  reviewAction === "UPHOLD" ? "danger" : "primary"
                }`}
                disabled={submitting}
                onClick={handleCommitComplaint}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang xử lý...
                  </>
                ) : reviewAction === "UPHOLD" ? (
                  "Xác nhận gỡ tài liệu"
                ) : (
                  "Xác nhận bác bỏ"
                )}
              </button>
            </>
          ) : (
            <>
              <Link
                href={`/admin/complaints/${selected.id}`}
                className="ad-btn secondary mr-auto"
              >
                <ExternalLink className="h-4 w-4" />
                Mở trang chi tiết
              </Link>
              <button
                type="button"
                className="ad-btn secondary"
                onClick={() => setSelected(null)}
              >
                Đóng
              </button>
              {selected.status === "PENDING" && (
                <>
                  <button
                    type="button"
                    className="ad-btn secondary"
                    onClick={() => {
                      setReviewAction("REJECT");
                      setErrorMsg("");
                    }}
                  >
                    Bác bỏ
                  </button>
                  <button
                    type="button"
                    className="ad-btn danger"
                    onClick={() => {
                      setReviewAction("UPHOLD");
                      setErrorMsg("");
                    }}
                  >
                    <Check className="h-4 w-4" />
                    Chấp nhận hợp lệ
                  </button>
                </>
              )}
            </>
          ))
        }
      >
        {selected && !reviewAction && (
          <>
            <div className="ad-detail-head">
              <div className="ad-person">
                <span className="ad-person-avatar tone-2">
                  {getInitials(selected.reporterName)}
                </span>
                <div>
                  <strong className="block">{selected.reporterName}</strong>
                  <small className="ad-meta mt-0">
                    {selected.reporterEmail || formatVietnamDateTime(selected.createdAt)}
                  </small>
                </div>
              </div>
              <StatusBadge status={selected.status} context="complaint" />
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold">Nội dung phản ánh</h3>
              <p className="ad-detail-description">{selected.reason}</p>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold">Tài liệu liên quan</h3>
              <div className="ad-related">
                <div className="ad-doc-cell flex-1">
                  <span className="ad-file-icon tone-0">
                    <FileText className="h-[18px] w-[18px]" />
                    <small>PDF</small>
                  </span>
                  <span className="min-w-0">
                    <strong>{selected.document.title}</strong>
                    <small>
                      {selected.document.subjectCode} ·{" "}
                      {selected.document.subjectName}
                    </small>
                  </span>
                </div>
                <StatusBadge status={selected.document.status} />
                <Link
                  href={`/admin/documents/${selected.document.id}`}
                  className="ad-btn secondary"
                >
                  Xem tài liệu
                </Link>
              </div>
            </div>

            {selected.resolutionNote && (
              <div className="ad-notice">
                <Info className="h-5 w-5 shrink-0" />
                <div>
                  <strong>
                    Kết quả xử lý
                    {selected.resolverName ? ` · ${selected.resolverName}` : ""}
                  </strong>
                  <p>{selected.resolutionNote}</p>
                </div>
              </div>
            )}
          </>
        )}

        {selected && reviewAction && (
          <>
            <div
              className={`ad-notice ${
                reviewAction === "UPHOLD" ? "ad-red" : "ad-green"
              }`}
            >
              {reviewAction === "UPHOLD" ? (
                <AlertTriangle className="h-5 w-5 shrink-0" />
              ) : (
                <Info className="h-5 w-5 shrink-0" />
              )}
              <div>
                {reviewAction === "UPHOLD"
                  ? `Tài liệu "${selected.document.title}" sẽ bị gỡ bỏ (REMOVED) và ngừng tải xuống vĩnh viễn.`
                  : `Khiếu nại sẽ bị bác bỏ (REJECTED) và tài liệu "${selected.document.title}" được khôi phục về APPROVED.`}
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="ad-resolution-note"
                className="block text-sm font-semibold"
              >
                Ghi chú kết quả xác minh{" "}
                <span className="text-[var(--ad-red)]">*</span>
              </label>
              <textarea
                id="ad-resolution-note"
                className="ad-textarea"
                rows={4}
                maxLength={2000}
                required
                disabled={submitting}
                value={resolutionNote}
                onChange={(e) => {
                  setResolutionNote(e.target.value);
                  setErrorMsg("");
                }}
                placeholder="Ghi rõ căn cứ xác minh và quyết định xử lý..."
              />
            </div>

            {errorMsg && (
              <p className="text-sm font-medium text-[var(--ad-red)]" role="alert">
                {errorMsg}
              </p>
            )}
          </>
        )}
      </ModalDialog>
    </>
  );
}
