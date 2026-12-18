"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Files,
  Info,
  Plus,
  Search,
  Upload,
  XCircle,
} from "lucide-react";

import { DynamicBookCover } from "@/components/v2/book-cover";
import { ModalDialog } from "@/components/v2/modal-dialog";
import { StatusBadge } from "@/components/status-badge";
import {
  formatCopyrightType,
  formatFileSize,
  formatVietnamDateTime,
  formatVietnamShortDate,
  normalizeVietnamese,
} from "@/lib/ui-helpers";

export type MyDocumentAudit = {
  id: string;
  action: string;
  reason: string | null;
  createdAt: string;
};

export type MyDocumentItem = {
  id: string;
  title: string;
  description: string | null;
  subjectCode: string;
  subjectName: string;
  fileName: string | null;
  fileSize: number | null;
  status: string;
  copyrightType: string;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  auditLogs: MyDocumentAudit[];
};

type MyDocumentsClientProps = {
  documents: MyDocumentItem[];
};

const PAGE_SIZE = 6;

const STAT_CARDS = [
  { key: "ALL", label: "Tất cả tài liệu", icon: Files, color: "" },
  { key: "APPROVED", label: "Đã duyệt", icon: CheckCircle2, color: "green" },
  { key: "PENDING", label: "Chờ duyệt", icon: Clock3, color: "amber" },
  { key: "REJECTED", label: "Từ chối", icon: XCircle, color: "red" },
] as const;

export function MyDocumentsClient({ documents }: MyDocumentsClientProps) {
  const [filter, setFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"new" | "old" | "az" | "status">("new");
  const [page, setPage] = useState(1);
  const [activeDoc, setActiveDoc] = useState<MyDocumentItem | null>(null);

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = {
      ALL: documents.length,
      APPROVED: 0,
      PENDING: 0,
      REJECTED: 0,
      UNDER_REVIEW: 0,
      REMOVED: 0,
    };
    for (const d of documents) {
      map[d.status] = (map[d.status] || 0) + 1;
    }
    return map;
  }, [documents]);

  const filtered = useMemo(() => {
    const terms = normalizeVietnamese(query).split(/\s+/).filter(Boolean);
    const list = documents.filter((d) => {
      if (filter !== "ALL" && d.status !== filter) return false;
      if (terms.length > 0) {
        const hay = normalizeVietnamese(
          `${d.title} ${d.subjectName} ${d.subjectCode}`,
        );
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "az") return a.title.localeCompare(b.title, "vi");
      if (sort === "old") return a.createdAt.localeCompare(b.createdAt);
      if (sort === "status") return a.status.localeCompare(b.status);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [documents, filter, query, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  const tabs = useMemo(() => {
    const base: Array<{ key: string; label: string }> = [
      { key: "ALL", label: "Tất cả" },
      { key: "APPROVED", label: "Đã duyệt" },
      { key: "PENDING", label: "Chờ duyệt" },
      { key: "REJECTED", label: "Từ chối" },
    ];
    if (statusCounts.UNDER_REVIEW > 0) {
      base.push({ key: "UNDER_REVIEW", label: "Đang xem xét" });
    }
    if (statusCounts.REMOVED > 0) {
      base.push({ key: "REMOVED", label: "Đã gỡ bỏ" });
    }
    return base;
  }, [statusCounts]);

  function resetFilters() {
    setFilter("ALL");
    setQuery("");
    setSort("new");
    setPage(1);
  }

  return (
    <div>
      {/* Hero Banner */}
      <section className="my-hero">
        <div className="my-intro">
          <div className="my-crumb">
            <Link href="/documents">
              <ChevronLeft className="h-4 w-4" />
              Thư viện số
            </Link>
          </div>
          <h1>Tài liệu của tôi</h1>
          <p>
            Quản lý tài liệu đã đóng góp và theo dõi trạng thái kiểm duyệt bản
            quyền từ cán bộ thư viện.
          </p>
          <Link href="/documents/upload" className="btn">
            <Plus className="h-4 w-4" />
            Đăng tải tài liệu mới
          </Link>
        </div>

        <div className="my-hero-art" aria-hidden="true">
          <span className="my-art-orbit" />
          <span className="my-art-orbit second" />
          <span className="my-art-file back" />
          <span className="my-art-file front">
            <i />
            <b>PDF</b>
            <span />
            <span />
            <span />
          </span>
          <span className="my-art-check">
            <CheckCircle2 className="h-9 w-9" />
          </span>
        </div>
      </section>

      {/* 4 Clickable Stat Cards */}
      <div className="my-stats">
        {STAT_CARDS.map((card) => {
          const Icon = card.icon;
          const selected = filter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              aria-pressed={selected}
              className={`panel my-stat ${card.color} ${
                selected ? "selected" : ""
              }`}
              onClick={() => {
                setFilter(card.key);
                setPage(1);
              }}
            >
              <span className="my-stat-icon">
                <Icon className="h-6 w-6" />
              </span>
              <span className="my-stat-copy">
                <small>{card.label}</small>
                <strong>{statusCounts[card.key] || 0}</strong>
              </span>
            </button>
          );
        })}
      </div>

      {/* Document Table Panel */}
      <section className="panel my-library">
        <div className="my-panel-head">
          <div>
            <h2>Danh sách tài liệu</h2>
            <span className="my-count">{filtered.length} tài liệu</span>
          </div>

          <div className="my-tools">
            <label className="my-search">
              <Search className="h-[17px] w-[17px] shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm tên tài liệu, mã môn..."
                aria-label="Tìm tài liệu của tôi"
              />
            </label>

            <label className="my-select">
              <select
                aria-label="Sắp xếp tài liệu"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as "new" | "old" | "az" | "status");
                  setPage(1);
                }}
              >
                <option value="new">Mới nhất</option>
                <option value="old">Cũ nhất</option>
                <option value="az">Tên A–Z</option>
                <option value="status">Trạng thái</option>
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>

        <div className="my-tabs" aria-label="Lọc theo trạng thái">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={filter === tab.key}
              onClick={() => {
                setFilter(tab.key);
                setPage(1);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="empty-state py-14">
            <div className="my-stat-icon">
              {documents.length > 0 ? (
                <Search className="h-6 w-6" />
              ) : (
                <Files className="h-6 w-6" />
              )}
            </div>
            <h3>
              {documents.length > 0
                ? "Không tìm thấy tài liệu phù hợp"
                : "Bạn chưa đăng tải tài liệu nào"}
            </h3>
            <p className="text-sm">
              {documents.length > 0
                ? "Thử thay đổi từ khóa tìm kiếm hoặc chọn trạng thái khác."
                : "Hãy chia sẻ tài liệu học tập đầu tiên của bạn tới cộng đồng sinh viên."}
            </p>
            {documents.length > 0 ? (
              <button
                type="button"
                className="btn secondary"
                onClick={resetFilters}
              >
                Xóa bộ lọc
              </button>
            ) : (
              <Link href="/documents/upload" className="btn">
                <Plus className="h-4 w-4" />
                Đăng tải tài liệu
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="my-table-scroll">
              <table className="my-table">
                <thead>
                  <tr>
                    <th scope="col">Tài liệu</th>
                    <th scope="col">Môn học</th>
                    <th scope="col">Ngày đăng</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col" className="text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((doc) => (
                    <tr key={doc.id}>
                      <td>
                        <button
                          type="button"
                          className="my-name"
                          onClick={() => setActiveDoc(doc)}
                        >
                          <DynamicBookCover
                            title={doc.title}
                            subjectCode={doc.subjectCode}
                            subjectName={doc.subjectName}
                            variant="mini"
                          />
                          <span className="my-name-copy">
                            <strong>{doc.title}</strong>
                            <small>
                              <span className="my-pdf">PDF</span>
                              {formatFileSize(doc.fileSize)}
                            </small>
                          </span>
                        </button>
                      </td>
                      <td>
                        <div className="my-subject">
                          <strong className="block font-medium">
                            {doc.subjectName}
                          </strong>
                          <small>{doc.subjectCode}</small>
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-[var(--muted)]">
                        {formatVietnamShortDate(doc.createdAt)}
                      </td>
                      <td>
                        <StatusBadge status={doc.status} />
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="my-detail-btn"
                          onClick={() => setActiveDoc(doc)}
                        >
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="my-table-footer">
              <span>
                Hiển thị {start + 1}–{Math.min(start + PAGE_SIZE, filtered.length)}{" "}
                / {filtered.length} tài liệu
              </span>
              <div className="my-pages">
                <button
                  type="button"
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
                  aria-label="Trang sau"
                  disabled={safePage === totalPages}
                  onClick={() => setPage(safePage + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </footer>
          </>
        )}
      </section>

      {/* Review Process Guide */}
      <section className="panel my-review-guide">
        <div className="my-guide-title">
          <span className="my-guide-icon">
            <Info className="h-5 w-5" />
          </span>
          <div>
            <h2>Quy trình xét duyệt tài liệu</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Theo dõi từng bước xử lý ngay trong danh sách tài liệu của bạn.
            </p>
          </div>
        </div>

        <div className="my-guide-items">
          <div>
            <span className="my-guide-step">
              <Upload className="h-4 w-4" />
            </span>
            <span>
              <strong className="block text-sm">Đã gửi</strong>
              <small>Thông tin, bản quyền và tệp PDF đã được ghi nhận.</small>
            </span>
          </div>
          <span className="my-guide-line" />
          <div>
            <span className="my-guide-step amber">
              <Clock3 className="h-4 w-4" />
            </span>
            <span>
              <strong className="block text-sm">Chờ duyệt</strong>
              <small>Thủ thư xác minh nội dung và bản quyền.</small>
            </span>
          </div>
          <span className="my-guide-line" />
          <div>
            <span className="my-guide-step green">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <span>
              <strong className="block text-sm">Kết quả</strong>
              <small>Công khai trên thư viện hoặc trả về kèm lý do.</small>
            </span>
          </div>
        </div>
      </section>

      {/* Document Detail Modal */}
      <ModalDialog
        open={Boolean(activeDoc)}
        onClose={() => setActiveDoc(null)}
        title="Chi tiết tài liệu"
        subtitle="Thông tin tài liệu đã đóng góp"
        wide
        footer={
          activeDoc && (
            <>
              <button
                type="button"
                className="btn secondary"
                onClick={() => setActiveDoc(null)}
              >
                Đóng
              </button>
              {activeDoc.status === "APPROVED" && (
                <Link href={`/documents/${activeDoc.id}`} className="btn">
                  <ExternalLink className="h-4 w-4" />
                  Mở trong thư viện
                </Link>
              )}
              {activeDoc.status === "REJECTED" && (
                <Link
                  href={`/documents/upload?retryId=${encodeURIComponent(activeDoc.id)}`}
                  className="btn"
                >
                  <Upload className="h-4 w-4" />
                  Đăng tải lại
                </Link>
              )}
            </>
          )
        }
      >
        {activeDoc && (
          <>
            <div className="my-detail-head">
              <DynamicBookCover
                title={activeDoc.title}
                subjectCode={activeDoc.subjectCode}
                subjectName={activeDoc.subjectName}
                variant="mini-large"
              />
              <div className="min-w-0 flex-1">
                <StatusBadge status={activeDoc.status} />
                <h3 className="mt-2 text-xl">{activeDoc.title}</h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {activeDoc.subjectName} · {activeDoc.subjectCode}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="my-pdf">PDF</span>
                  <small>{formatFileSize(activeDoc.fileSize)}</small>
                </div>
              </div>
            </div>

            <div
              className={`my-detail-review ${
                activeDoc.status === "APPROVED"
                  ? "green"
                  : activeDoc.status === "PENDING" ||
                      activeDoc.status === "UNDER_REVIEW"
                    ? "amber"
                    : "red"
              }`}
            >
              <Info className="h-5 w-5 shrink-0" />
              <div>
                <strong>
                  {activeDoc.status === "APPROVED"
                    ? "Tài liệu đã được phê duyệt"
                    : activeDoc.status === "PENDING"
                      ? "Đang chờ thủ thư xét duyệt"
                      : activeDoc.status === "UNDER_REVIEW"
                        ? "Tài liệu đang được xem xét khiếu nại"
                        : activeDoc.status === "REMOVED"
                          ? "Tài liệu đã bị gỡ bỏ"
                          : "Tài liệu chưa được phê duyệt"}
                </strong>
                <p className="mt-1 text-sm">
                  {activeDoc.status === "APPROVED"
                    ? "Tài liệu đã đủ điều kiện và đang được hiển thị trong thư viện số."
                    : activeDoc.status === "PENDING"
                      ? "Tài liệu chưa công khai. Cán bộ thư viện sẽ kiểm tra nội dung và bản quyền sớm nhất."
                      : activeDoc.status === "REJECTED"
                        ? activeDoc.rejectionReason ||
                          "Tài liệu không đạt yêu cầu kiểm duyệt."
                        : activeDoc.status === "UNDER_REVIEW"
                          ? "Tài liệu tạm ngừng phân phối để cán bộ xác minh khiếu nại bản quyền."
                          : "Tài liệu đã bị gỡ bỏ sau khi xác minh khiếu nại bản quyền."}
                </p>
              </div>
            </div>

            <dl className="up-review-list my-0">
              <div>
                <dt>Ngày đăng tải</dt>
                <dd>{formatVietnamDateTime(activeDoc.createdAt)}</dd>
              </div>
              <div>
                <dt>Mã môn học</dt>
                <dd>{activeDoc.subjectCode}</dd>
              </div>
              <div>
                <dt>Tên tệp PDF</dt>
                <dd>{activeDoc.fileName || "—"}</dd>
              </div>
              <div>
                <dt>Loại bản quyền</dt>
                <dd>{formatCopyrightType(activeDoc.copyrightType)}</dd>
              </div>
              <div>
                <dt>Mô tả</dt>
                <dd>{activeDoc.description || "Không có mô tả."}</dd>
              </div>
            </dl>

            <div className="my-timeline">
              <h3>Tiến trình xử lý</h3>
              <div>
                <span className="my-tick done">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <section>
                  <strong>Đã gửi tài liệu</strong>
                  <small>{formatVietnamDateTime(activeDoc.createdAt)}</small>
                </section>
              </div>

              <div>
                <span
                  className={`my-tick ${
                    activeDoc.status === "PENDING" ? "waiting" : "done"
                  }`}
                >
                  {activeDoc.status === "PENDING" ? (
                    <Clock3 className="h-4 w-4" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                </span>
                <section>
                  <strong>
                    {activeDoc.status === "PENDING"
                      ? "Đang chờ cán bộ kiểm tra"
                      : "Đã qua bước kiểm tra"}
                  </strong>
                  <small>
                    {activeDoc.status === "PENDING"
                      ? "Chờ phản hồi từ thủ thư / quản trị viên"
                      : formatVietnamDateTime(activeDoc.updatedAt)}
                  </small>
                </section>
              </div>

              <div>
                <span
                  className={`my-tick ${
                    activeDoc.status === "APPROVED"
                      ? "done"
                      : activeDoc.status === "REJECTED" ||
                          activeDoc.status === "REMOVED"
                        ? "failed"
                        : "waiting"
                  }`}
                >
                  {activeDoc.status === "APPROVED" ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : activeDoc.status === "REJECTED" ||
                    activeDoc.status === "REMOVED" ? (
                    <XCircle className="h-4 w-4" />
                  ) : (
                    <Clock3 className="h-4 w-4" />
                  )}
                </span>
                <section>
                  <strong>
                    {activeDoc.status === "APPROVED"
                      ? "Đã duyệt & công khai"
                      : activeDoc.status === "REJECTED"
                        ? "Đã từ chối"
                        : activeDoc.status === "REMOVED"
                          ? "Đã gỡ bỏ"
                          : activeDoc.status === "UNDER_REVIEW"
                            ? "Đang xem xét khiếu nại"
                            : "Chưa có kết quả"}
                  </strong>
                  <small>
                    {activeDoc.auditLogs.length > 0
                      ? activeDoc.auditLogs[activeDoc.auditLogs.length - 1]
                          .reason || formatVietnamDateTime(activeDoc.updatedAt)
                      : "Đang cập nhật"}
                  </small>
                </section>
              </div>
            </div>
          </>
        )}
      </ModalDialog>
    </div>
  );
}
