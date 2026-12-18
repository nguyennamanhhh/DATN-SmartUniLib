"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Info,
  Loader2,
  Search,
} from "lucide-react";

import { ModalDialog } from "@/components/v2/modal-dialog";
import { useToast } from "@/components/v2/toast-provider";
import { StatusBadge } from "@/components/status-badge";
import {
  formatVietnamDateTime,
  formatVietnamFullDate,
  formatVietnamShortDate,
  formatVietnamTime,
  getInitials,
  normalizeVietnamese,
} from "@/lib/ui-helpers";

export type AdminBookingRow = {
  id: string;
  roomId: string;
  roomName: string;
  roomCapacity: number;
  studentName: string;
  studentEmail: string;
  studentId: string | null;
  startTime: string;
  endTime: string;
  dateKey: string;
  status: string;
  checkedInAt: string | null;
};

type AdminRoomOption = {
  id: string;
  name: string;
};

type AdminBookingsClientProps = {
  bookings: AdminBookingRow[];
  rooms: AdminRoomOption[];
  todayKey: string;
  serverNowMs: number;
  initialDate?: string;
  initialRoomId?: string;
  initialStatus?: string;
};

const PAGE_SIZE = 7;
const EARLY_CHECK_IN_MS = 30 * 60 * 1000;
const GRACE_MS = 15 * 60 * 1000;

const TABS = [
  { key: "ALL", label: "Tất cả" },
  { key: "CONFIRMED", label: "Đã xác nhận" },
  { key: "CHECKED_IN", label: "Đã nhận phòng" },
  { key: "WAITING", label: "Chờ cập nhật" },
  { key: "CANCELLED_BY_USER", label: "Đã hủy" },
  { key: "NO_SHOW", label: "Vắng mặt" },
] as const;

function getBookingState(b: AdminBookingRow, nowMs: number): string {
  if (b.status !== "CONFIRMED") return b.status;
  if (b.checkedInAt) return "CHECKED_IN";
  if (new Date(b.endTime).getTime() < nowMs) return "WAITING";
  return "CONFIRMED";
}

function canCheckIn(b: AdminBookingRow, nowMs: number): boolean {
  if (b.status !== "CONFIRMED" || b.checkedInAt !== null) return false;
  const startMs = new Date(b.startTime).getTime();
  const endMs = new Date(b.endTime).getTime();
  return (
    nowMs >= startMs - EARLY_CHECK_IN_MS &&
    nowMs <= startMs + GRACE_MS &&
    nowMs < endMs
  );
}

function isOverdueNoShow(b: AdminBookingRow, nowMs: number): boolean {
  if (b.status !== "CONFIRMED" || b.checkedInAt !== null) return false;
  return nowMs > new Date(b.startTime).getTime() + GRACE_MS;
}

export function AdminBookingsClient({
  bookings,
  rooms,
  todayKey,
  serverNowMs,
  initialDate,
  initialRoomId = "ALL",
  initialStatus = "ALL",
}: AdminBookingsClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [selectedDay, setSelectedDay] = useState(
    initialDate === "all" ? "" : initialDate || todayKey,
  );
  const [roomFilter, setRoomFilter] = useState(initialRoomId || "ALL");
  const [statusFilter, setStatusFilter] = useState(initialStatus || "ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [detailBooking, setDetailBooking] = useState<AdminBookingRow | null>(
    null,
  );
  const [checkInTarget, setCheckInTarget] = useState<AdminBookingRow | null>(
    null,
  );
  const [checkingIn, setCheckingIn] = useState(false);

  const [noShowOpen, setNoShowOpen] = useState(false);
  const [processingNoShows, setProcessingNoShows] = useState(false);
  const [nowMs, setNowMs] = useState(serverNowMs);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const todayBookings = useMemo(
    () => bookings.filter((b) => b.dateKey === todayKey),
    [bookings, todayKey],
  );
  const checkedInToday = todayBookings.filter(
    (b) => b.status === "CONFIRMED" && b.checkedInAt !== null,
  ).length;
  const overdueBookings = useMemo(
    () => bookings.filter((b) => isOverdueNoShow(b, nowMs)),
    [bookings, nowMs],
  );

  const dateScopedBookings = useMemo(
    () =>
      selectedDay
        ? bookings.filter((b) => b.dateKey === selectedDay)
        : bookings,
    [bookings, selectedDay],
  );

  const tabCounts = useMemo(() => {
    const map: Record<string, number> = { ALL: dateScopedBookings.length };
    for (const b of dateScopedBookings) {
      const st = getBookingState(b, nowMs);
      map[st] = (map[st] || 0) + 1;
    }
    return map;
  }, [dateScopedBookings, nowMs]);

  const filtered = useMemo(() => {
    const q = normalizeVietnamese(query);
    return dateScopedBookings
      .filter((b) => {
        if (
          statusFilter !== "ALL" &&
          getBookingState(b, nowMs) !== statusFilter
        ) {
          return false;
        }
        if (roomFilter !== "ALL" && b.roomId !== roomFilter) return false;
        if (q) {
          const hay = normalizeVietnamese(
            `${b.studentName} ${b.studentEmail} ${b.studentId || ""} Phòng ${b.roomName}`,
          );
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [dateScopedBookings, statusFilter, roomFilter, query, nowMs]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  async function handleCommitCheckIn() {
    if (!checkInTarget || checkingIn) return;

    try {
      setCheckingIn(true);
      const response = await fetch(
        `/api/admin/bookings/${encodeURIComponent(checkInTarget.id)}/check-in`,
        { method: "POST" },
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể check-in lịch đặt này");
      }

      showToast(data.message || "Xác nhận check-in thành công.");
      setCheckInTarget(null);
      setDetailBooking(null);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra";
      showToast(msg, "error");
    } finally {
      setCheckingIn(false);
    }
  }

  async function handleProcessNoShows() {
    if (processingNoShows) return;

    try {
      setProcessingNoShows(true);
      const response = await fetch("/api/admin/bookings/process-no-shows", {
        method: "POST",
        headers: { Accept: "application/json" },
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể xử lý lịch vắng mặt");
      }

      const processed = data.summary?.processedCount ?? data.processedCount ?? 0;
      const banned = data.summary?.bannedCount ?? data.bannedCount ?? 0;
      showToast(
        processed === 0
          ? "Không có lịch nào đủ điều kiện chuyển NO_SHOW."
          : `Đã chuyển ${processed} lịch sang NO_SHOW${banned > 0 ? ` (${banned} tài khoản bị tạm khóa 7 ngày)` : ""}.`,
      );
      setNoShowOpen(false);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra";
      showToast(msg, "error");
    } finally {
      setProcessingNoShows(false);
    }
  }

  return (
    <>
      <section className="ad-page-heading">
        <div>
          <h1>Quản lý đặt phòng</h1>
          <p>
            Theo dõi lượt đặt phòng học, xác nhận check-in và xử lý các trường
            hợp vắng mặt (NO_SHOW).
          </p>
        </div>
        <button
          type="button"
          className="ad-btn primary"
          onClick={() => setNoShowOpen(true)}
        >
          <AlertTriangle className="h-4 w-4" />
          Xử lý vắng mặt ({overdueBookings.length})
        </button>
      </section>

      {/* 3 KPI Stat Cards */}
      <div className="ad-stat-grid ad-stat-trio">
        <button
          type="button"
          className="ad-stat panel"
          onClick={() => {
            setSelectedDay(todayKey);
            setStatusFilter("ALL");
            setPage(1);
          }}
        >
          <span className="ad-stat-icon ad-blue">
            <CalendarDays className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Lượt đặt hôm nay</span>
            <strong>{todayBookings.length}</strong>
            <small>Tất cả trạng thái</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          type="button"
          className="ad-stat panel"
          onClick={() => {
            setSelectedDay(todayKey);
            setStatusFilter("CHECKED_IN");
            setPage(1);
          }}
        >
          <span className="ad-stat-icon ad-green">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Đã nhận phòng hôm nay</span>
            <strong>{checkedInToday}</strong>
            <small>Thủ thư đã xác nhận check-in</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          type="button"
          className="ad-stat panel"
          onClick={() => setNoShowOpen(true)}
        >
          <span className="ad-stat-icon ad-red">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Cần kiểm tra vắng mặt</span>
            <strong>{overdueBookings.length}</strong>
            <small>Quá 15 phút chưa check-in</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </button>
      </div>

      {/* Main Bookings List Panel */}
      <section className="panel ad-list-panel">
        <div className="ad-section-head">
          <div>
            <h2>Danh sách lượt đặt phòng</h2>
            <p className="capitalize">
              {selectedDay ? formatVietnamFullDate(selectedDay) : "Tất cả các ngày"}
            </p>
          </div>
          <button
            type="button"
            className="ad-btn secondary"
            onClick={() => {
              setSelectedDay(todayKey);
              setPage(1);
            }}
          >
            <CalendarDays className="h-4 w-4" />
            Hôm nay
          </button>
        </div>

        <div className="ad-tabs" aria-label="Lọc theo trạng thái đặt phòng">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={statusFilter === t.key ? "selected" : ""}
              aria-pressed={statusFilter === t.key}
              onClick={() => {
                setStatusFilter(t.key);
                setPage(1);
              }}
            >
              {t.label} <span>{tabCounts[t.key] || 0}</span>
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
              placeholder="Tìm sinh viên, email hoặc tên phòng..."
              aria-label="Tìm lịch đặt phòng"
            />
          </label>

          <label className="ad-date-input">
            <CalendarDays className="h-4 w-4 shrink-0" />
            <input
              type="date"
              value={selectedDay}
              onChange={(e) => {
                setSelectedDay(e.target.value);
                setPage(1);
              }}
              aria-label="Chọn ngày xem lịch"
            />
          </label>

          <label className="ad-select">
            <select
              value={roomFilter}
              onChange={(e) => {
                setRoomFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Lọc theo phòng học"
            >
              <option value="ALL">Tất cả phòng</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Phòng {r.name}
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>

          <button
            type="button"
            className="ad-btn secondary"
            onClick={() => {
              setSelectedDay("");
              setPage(1);
            }}
          >
            Tất cả ngày
          </button>
        </div>

        {visible.length === 0 ? (
          <div className="empty-state py-12">
            <Filter className="h-9 w-9 text-[var(--accent)]" />
            <h3>Không có lịch đặt phòng phù hợp</h3>
            <button
              type="button"
              className="ad-btn secondary"
              onClick={() => {
                setSelectedDay("");
                setRoomFilter("ALL");
                setStatusFilter("ALL");
                setQuery("");
                setPage(1);
              }}
            >
              Xem tất cả lịch đặt
            </button>
          </div>
        ) : (
          <>
            <div className="ad-table-scroll">
              <table className="ad-table">
                <thead>
                  <tr>
                    <th scope="col">Sinh viên</th>
                    <th scope="col">Phòng học</th>
                    <th scope="col">Khung giờ</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((b, idx) => {
                    const state = getBookingState(b, nowMs);
                    const checkable = canCheckIn(b, nowMs);
                    return (
                      <tr key={b.id}>
                        <td>
                          <div className="ad-person">
                            <span
                              className={`ad-person-avatar tone-${idx % 4}`}
                            >
                              {getInitials(b.studentName)}
                            </span>
                            <div className="min-w-0">
                              <span className="block truncate font-medium">
                                {b.studentName}
                              </span>
                              <small className="ad-meta mt-0">
                                {b.studentId || b.studentEmail}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <strong>Phòng {b.roomName}</strong>
                          <small className="ad-meta">
                            Sức chứa {b.roomCapacity} người
                          </small>
                        </td>
                        <td>
                          <strong className="tabular-nums">
                            {formatVietnamTime(b.startTime)} –{" "}
                            {formatVietnamTime(b.endTime)}
                          </strong>
                          <small className="ad-meta">
                            {formatVietnamShortDate(b.startTime)}
                          </small>
                        </td>
                        <td>
                          <StatusBadge status={state} />
                        </td>
                        <td>
                          <div className="ad-actions">
                            {checkable ? (
                              <button
                                type="button"
                                className="ad-btn primary"
                                onClick={() => setCheckInTarget(b)}
                              >
                                <Check className="h-4 w-4" />
                                Nhận phòng
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="ad-btn secondary"
                                onClick={() => setDetailBooking(b)}
                              >
                                <Eye className="h-4 w-4" />
                                Chi tiết
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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

      {/* Policy Notice */}
      <div className="ad-notice">
        <Info className="h-5 w-5 shrink-0" />
        <div>
          <strong>Quy tắc nhận phòng &amp; xử lý vắng mặt</strong>
          <p>
            Hỗ trợ check-in sớm tối đa 30 phút (nếu phòng đang trống) và tối đa
            15 phút sau giờ bắt đầu. Các lịch quá 15 phút chưa check-in sẽ bị
            chuyển NO_SHOW; sinh viên vắng mặt 3 lần sẽ tự động bị tạm khóa
            quyền đặt phòng 7 ngày.
          </p>
        </div>
      </div>

      {/* Booking Detail Modal */}
      <ModalDialog
        open={Boolean(detailBooking)}
        onClose={() => setDetailBooking(null)}
        title="Chi tiết lượt đặt phòng"
        subtitle="Thông tin sinh viên và trạng thái check-in"
        footer={
          detailBooking && (
            <>
              <button
                type="button"
                className="ad-btn secondary"
                onClick={() => setDetailBooking(null)}
              >
                Đóng
              </button>
              {canCheckIn(detailBooking, nowMs) && (
                <button
                  type="button"
                  className="ad-btn primary"
                  onClick={() => setCheckInTarget(detailBooking)}
                >
                  <Check className="h-4 w-4" />
                  Xác nhận nhận phòng
                </button>
              )}
            </>
          )
        }
      >
        {detailBooking && (
          <>
            <div className="ad-detail-head">
              <div className="ad-person">
                <span className="ad-person-avatar tone-0">
                  {getInitials(detailBooking.studentName)}
                </span>
                <div>
                  <strong className="block">{detailBooking.studentName}</strong>
                  <small className="ad-meta mt-0">
                    {detailBooking.studentEmail}
                  </small>
                </div>
              </div>
              <StatusBadge status={getBookingState(detailBooking, nowMs)} />
            </div>

            <dl className="ad-detail-grid">
              <div>
                <dt>Phòng học</dt>
                <dd>
                  Phòng {detailBooking.roomName} ({detailBooking.roomCapacity}{" "}
                  người)
                </dd>
              </div>
              <div>
                <dt>Ngày học</dt>
                <dd>{formatVietnamFullDate(detailBooking.dateKey)}</dd>
              </div>
              <div>
                <dt>Khung giờ</dt>
                <dd>
                  {formatVietnamTime(detailBooking.startTime)} –{" "}
                  {formatVietnamTime(detailBooking.endTime)}
                </dd>
              </div>
              <div>
                <dt>Thời gian check-in</dt>
                <dd>
                  {detailBooking.checkedInAt
                    ? formatVietnamDateTime(detailBooking.checkedInAt)
                    : "Chưa check-in"}
                </dd>
              </div>
            </dl>
          </>
        )}
      </ModalDialog>

      {/* Check-in Confirmation Modal */}
      <ModalDialog
        open={Boolean(checkInTarget)}
        onClose={() => !checkingIn && setCheckInTarget(null)}
        disableClose={checkingIn}
        title="Xác nhận nhận phòng?"
        subtitle={checkInTarget ? `Phòng ${checkInTarget.roomName}` : undefined}
        footer={
          <>
            <button
              type="button"
              className="ad-btn secondary"
              disabled={checkingIn}
              onClick={() => setCheckInTarget(null)}
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              className="ad-btn primary"
              disabled={checkingIn}
              onClick={handleCommitCheckIn}
            >
              {checkingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang xác nhận...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Xác nhận check-in
                </>
              )}
            </button>
          </>
        }
      >
        {checkInTarget && (
          <>
            <div className="ad-detail-head">
              <div className="ad-person">
                <span className="ad-person-avatar tone-1">
                  {getInitials(checkInTarget.studentName)}
                </span>
                <div>
                  <strong className="block">{checkInTarget.studentName}</strong>
                  <small className="ad-meta mt-0">
                    {formatVietnamShortDate(checkInTarget.startTime)} ·{" "}
                    {formatVietnamTime(checkInTarget.startTime)} –{" "}
                    {formatVietnamTime(checkInTarget.endTime)}
                  </small>
                </div>
              </div>
              <StatusBadge status="CONFIRMED" />
            </div>

            <div className="ad-notice ad-green">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div>
                Chỉ xác nhận check-in khi sinh viên đã có mặt tại quầy thủ thư.
                Nếu check-in sớm, hệ thống sẽ tự động kiểm tra phòng đang trống.
              </div>
            </div>
          </>
        )}
      </ModalDialog>

      {/* Overdue No-Show Batch Processing Modal */}
      <ModalDialog
        open={noShowOpen}
        onClose={() => !processingNoShows && setNoShowOpen(false)}
        disableClose={processingNoShows}
        title="Kiểm tra & xử lý vắng mặt (NO_SHOW)"
        subtitle={`${overdueBookings.length} lượt đặt đã quá 15 phút chưa được check-in`}
        wide
        footer={
          <>
            <button
              type="button"
              className="ad-btn secondary"
              disabled={processingNoShows}
              onClick={() => setNoShowOpen(false)}
            >
              Đóng
            </button>
            <button
              type="button"
              className="ad-btn danger"
              disabled={processingNoShows}
              onClick={handleProcessNoShows}
            >
              {processingNoShows ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                "Chạy xử lý NO_SHOW"
              )}
            </button>
          </>
        }
      >
        <div className="ad-notice ad-red">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <strong>Lưu ý trước khi chạy xử lý hàng loạt</strong>
            <p>
              Tất cả lượt đặt CONFIRMED quá 15 phút chưa check-in sẽ chuyển sang
              NO_SHOW, tăng số lần vi phạm của sinh viên và tự động tạm khóa
              quyền đặt phòng 7 ngày nếu đạt 3 lần.
            </p>
          </div>
        </div>

        {overdueBookings.length === 0 ? (
          <div className="empty-state py-6">
            <CheckCircle2 className="h-9 w-9 text-[var(--ad-green)]" />
            <h3>Không có lượt đặt quá hạn</h3>
            <p className="text-sm">
              Bạn vẫn có thể nhấn Chạy xử lý để máy chủ kiểm tra lại theo thời
              gian thực.
            </p>
          </div>
        ) : (
          <div className="ad-due-list">
            {overdueBookings.map((b) => (
              <div key={b.id} className="ad-due-item">
                <div>
                  <strong className="block">{b.studentName}</strong>
                  <small className="text-[var(--muted)]">
                    Phòng {b.roomName} · {formatVietnamShortDate(b.startTime)} ·{" "}
                    {formatVietnamTime(b.startTime)} –{" "}
                    {formatVietnamTime(b.endTime)}
                  </small>
                </div>
                <StatusBadge status="WAITING" />
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </>
  );
}
