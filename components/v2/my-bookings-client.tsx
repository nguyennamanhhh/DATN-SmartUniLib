"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  DoorOpen,
  Info,
  Loader2,
  Plus,
  Search,
  Users,
  X,
  XCircle,
} from "lucide-react";

import { ModalDialog } from "@/components/v2/modal-dialog";
import { useToast } from "@/components/v2/toast-provider";
import {
  addDaysToKey,
  formatVietnamDateTime,
  formatVietnamFullDate,
  formatVietnamShortDate,
  formatVietnamTime,
  formatVietnamWeekday,
  getRoomImageSrc,
  getRoomTypeLabel,
  normalizeVietnamese,
} from "@/lib/ui-helpers";

export type StudentBookingRecord = {
  id: string;
  roomId: string;
  roomName: string;
  roomCapacity: number;
  roomAvailable: boolean;
  startTime: string;
  endTime: string;
  status: string;
  checkedInAt: string | null;
  dateKey: string;
};

type MyBookingsClientProps = {
  bookings: StudentBookingRecord[];
  todayKey: string;
  serverNowMs: number;
  userNoShowCount: number;
  userBannedUntil: string | null;
};

type DerivedState = {
  kind: "UPCOMING" | "USED" | "CANCELLED" | "NO_SHOW" | "PENDING";
  label: string;
  tone: "blue" | "green" | "amber" | "gray" | "red";
  desc: string;
};

const PAGE_SIZE = 5;
const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const TABS: Array<{ key: string; label: string }> = [
  { key: "ALL", label: "Tất cả" },
  { key: "UPCOMING", label: "Sắp tới" },
  { key: "USED", label: "Đã sử dụng" },
  { key: "CANCELLED", label: "Đã hủy" },
  { key: "NO_SHOW", label: "Vắng mặt" },
  { key: "PENDING", label: "Chờ cập nhật" },
];

function deriveBookingState(
  b: StudentBookingRecord,
  nowMs: number,
): DerivedState {
  if (b.status === "CANCELLED_BY_USER") {
    return {
      kind: "CANCELLED",
      label: "Đã hủy",
      tone: "gray",
      desc: "Lượt đặt đã được bạn hủy trước giờ bắt đầu.",
    };
  }
  if (b.status === "NO_SHOW") {
    return {
      kind: "NO_SHOW",
      label: "Vắng mặt",
      tone: "red",
      desc: "Thủ thư đã ghi nhận vắng mặt vì quá 15 phút không check-in.",
    };
  }
  const startMs = new Date(b.startTime).getTime();
  const endMs = new Date(b.endTime).getTime();

  if (endMs <= nowMs) {
    if (b.checkedInAt) {
      return {
        kind: "USED",
        label: "Đã sử dụng",
        tone: "green",
        desc: "Bạn đã hoàn thành check-in và kết thúc lượt học.",
      };
    }
    return {
      kind: "PENDING",
      label: "Chờ cập nhật",
      tone: "amber",
      desc: "Lượt đặt đã kết thúc nhưng chưa ghi nhận check-in hoặc xử lý vắng mặt.",
    };
  }
  if (b.checkedInAt) {
    return {
      kind: "UPCOMING",
      label: "Đã nhận phòng",
      tone: "green",
      desc: "Thủ thư đã xác nhận bạn nhận phòng.",
    };
  }
  if (startMs <= nowMs) {
    return {
      kind: "UPCOMING",
      label: "Đang diễn ra",
      tone: "amber",
      desc: "Hãy đến quầy thủ thư ngay để xác nhận check-in.",
    };
  }
  return {
    kind: "UPCOMING",
    label: "Đã xác nhận",
    tone: "blue",
    desc: "Lịch đã được xác nhận. Hãy đến đúng giờ để nhận phòng.",
  };
}

function canCancelBooking(b: StudentBookingRecord, nowMs: number): boolean {
  return (
    b.status === "CONFIRMED" &&
    b.checkedInAt === null &&
    new Date(b.startTime).getTime() > nowMs
  );
}

function getDurationMinutes(b: StudentBookingRecord): number {
  return Math.max(
    0,
    Math.round(
      (new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 60000,
    ),
  );
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function BookingStateBadge({ state }: { state: DerivedState }) {
  const Icon =
    state.tone === "green"
      ? CheckCircle2
      : state.tone === "blue"
        ? CalendarCheck
        : state.tone === "amber"
          ? Clock3
          : state.tone === "red"
            ? AlertTriangle
            : XCircle;

  return (
    <span className={`bk-status bk-${state.tone}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{state.label}</span>
    </span>
  );
}

export function MyBookingsClient({
  bookings,
  todayKey,
  serverNowMs,
  userNoShowCount,
  userBannedUntil,
}: MyBookingsClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const tomorrowKey = addDaysToKey(todayKey, 1);
  const [tab, setTab] = useState("ALL");
  const [selectedDay, setSelectedDay] = useState("");
  const [monthKey, setMonthKey] = useState(() => todayKey.slice(0, 7));
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<"recent" | "new" | "old">("recent");
  const [page, setPage] = useState(1);

  const [detailBooking, setDetailBooking] =
    useState<StudentBookingRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<StudentBookingRecord | null>(
    null,
  );
  const [cancelling, setCancelling] = useState(false);
  const [nowMs, setNowMs] = useState(serverNowMs);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const upcomingList = useMemo(() => {
    return bookings
      .filter((b) => deriveBookingState(b, nowMs).kind === "UPCOMING")
      .sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
      );
  }, [bookings, nowMs]);

  const featuredBooking = upcomingList[0] || null;
  const usedCount = bookings.filter(
    (b) => deriveBookingState(b, nowMs).kind === "USED",
  ).length;

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: bookings.length };
    for (const b of bookings) {
      const k = deriveBookingState(b, nowMs).kind;
      counts[k] = (counts[k] || 0) + 1;
    }
    return counts;
  }, [bookings, nowMs]);

  // Monthly calendar grid
  const calendarCells = useMemo(() => {
    const [y, m] = monthKey.split("-").map(Number);
    const first = `${monthKey}-01`;
    const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;
    const startKey = addDaysToKey(first, -offset);

    return Array.from({ length: totalCells }, (_, i) => {
      const dayKey = addDaysToKey(startKey, i);
      const dayMatches = bookings.filter((b) => b.dateKey === dayKey);
      const hasUpcoming = dayMatches.some(
        (b) => deriveBookingState(b, nowMs).kind === "UPCOMING",
      );
      return {
        dayKey,
        inMonth: dayKey.startsWith(monthKey),
        count: dayMatches.length,
        hasUpcoming,
        isToday: dayKey === todayKey,
      };
    });
  }, [bookings, monthKey, nowMs, todayKey]);

  const filtered = useMemo(() => {
    const terms = normalizeVietnamese(query).split(/\s+/).filter(Boolean);
    const list = bookings.filter((b) => {
      const st = deriveBookingState(b, nowMs);
      if (tab !== "ALL" && st.kind !== tab) return false;
      if (selectedDay && b.dateKey !== selectedDay) return false;
      if (terms.length > 0) {
        const hay = normalizeVietnamese(
          `Phòng ${b.roomName} ${st.label} ${formatVietnamTime(b.startTime)} ${formatVietnamTime(b.endTime)}`,
        );
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const ta = new Date(a.startTime).getTime();
      const tb = new Date(b.startTime).getTime();
      if (order === "old") return ta - tb;
      if (order === "new") return tb - ta;
      const aUp = deriveBookingState(a, nowMs).kind === "UPCOMING";
      const bUp = deriveBookingState(b, nowMs).kind === "UPCOMING";
      if (aUp !== bUp) return aUp ? -1 : 1;
      return aUp ? ta - tb : tb - ta;
    });
  }, [bookings, nowMs, tab, selectedDay, query, order]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  const isBanned =
    userBannedUntil !== null && new Date(userBannedUntil).getTime() > nowMs;

  async function handleConfirmCancel() {
    if (!cancelTarget || cancelling) return;

    try {
      setCancelling(true);
      const response = await fetch(
        `/api/bookings/${encodeURIComponent(cancelTarget.id)}/cancel`,
        {
          method: "POST",
          headers: { Accept: "application/json" },
        },
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể hủy lịch đặt");
      }

      setCancelTarget(null);
      setDetailBooking(null);
      showToast(data.message || "Đã hủy lịch đặt phòng thành công.");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra";
      showToast(msg, "error");
    } finally {
      setCancelling(false);
    }
  }

  function resetFilters() {
    setTab("ALL");
    setSelectedDay("");
    setQuery("");
    setOrder("recent");
    setPage(1);
  }

  const [calYear, calMonth] = monthKey.split("-").map(Number);

  return (
    <div>
      {/* Hero Banner */}
      <section className="bk-hero">
        <div className="bk-hero-copy">
          <h1>Lịch đặt của tôi</h1>
          <p>
            Theo dõi lịch học nhóm, đến nhận phòng đúng giờ và quản lý các lượt
            đặt phòng của bạn.
          </p>
          <div className="bk-hero-meta">
            <span>
              <CalendarDays className="h-4 w-4" />
              <strong>{upcomingList.length}</strong> lượt sắp tới
            </span>
            <span>
              <CheckCircle2 className="h-4 w-4" />
              <strong>{usedCount}</strong> lượt đã sử dụng
            </span>
          </div>
        </div>

        <div className="bk-hero-art" aria-hidden="true">
          <span className="bk-orbit" />
          <span className="bk-orbit second" />
          <span className="bk-art-calendar">
            <i />
            <b>{todayKey.slice(-2)}</b>
            <div>
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </span>
          <span className="bk-art-clock">
            <Clock3 className="h-8 w-8" />
          </span>
        </div>

        <div className="bk-hero-action">
          <Link href="/rooms" className="btn">
            <Plus className="h-4 w-4" />
            Đặt phòng mới
          </Link>
        </div>
      </section>

      {/* Top Grid: Nearest Booking Ticket + Interactive Month Calendar */}
      <section className="bk-top-grid">
        <article className="panel bk-feature">
          <div className="bk-section-head">
            <h2>Lịch gần nhất</h2>
            <span className="bk-feature-count">
              {upcomingList.length} lượt sắp tới
            </span>
          </div>

          {featuredBooking ? (
            <>
              <div className="bk-ticket">
                <div className="bk-ticket-photo">
                  <img
                    src={getRoomImageSrc(featuredBooking.roomCapacity)}
                    alt={`Phòng ${featuredBooking.roomName}`}
                  />
                  <div className="bk-date-chip">
                    <small>
                      {featuredBooking.dateKey === todayKey
                        ? "Hôm nay"
                        : featuredBooking.dateKey === tomorrowKey
                          ? "Ngày mai"
                          : formatVietnamWeekday(
                              featuredBooking.dateKey,
                              "short",
                            )}
                    </small>
                    <strong>{featuredBooking.dateKey.slice(8, 10)}</strong>
                    <span>Tháng {Number(featuredBooking.dateKey.slice(5, 7))}</span>
                  </div>
                </div>

                <div className="bk-ticket-content">
                  <div>
                    <BookingStateBadge
                      state={deriveBookingState(featuredBooking, nowMs)}
                    />
                  </div>
                  <h3>Phòng {featuredBooking.roomName}</h3>
                  <p className="flex items-center gap-1.5 text-sm text-[var(--muted)]">
                    <Users className="h-4 w-4" />
                    {getRoomTypeLabel(featuredBooking.roomCapacity)} ·{" "}
                    {featuredBooking.roomCapacity} người
                  </p>
                  <div className="bk-ticket-time">
                    <span>
                      <Clock3 className="h-5 w-5" />
                    </span>
                    <div>
                      <strong>
                        {formatVietnamTime(featuredBooking.startTime)} –{" "}
                        {formatVietnamTime(featuredBooking.endTime)}
                      </strong>
                      <small className="block">
                        {getDurationMinutes(featuredBooking)} phút ·{" "}
                        {formatVietnamShortDate(featuredBooking.startTime)}
                      </small>
                    </div>
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                    <Info className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    {featuredBooking.checkedInAt
                      ? `Đã check-in lúc ${formatVietnamTime(featuredBooking.checkedInAt)}`
                      : "Nhận phòng tại quầy thủ thư trong 15 phút đầu"}
                  </p>
                </div>
              </div>

              <div className="bk-feature-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setDetailBooking(featuredBooking)}
                >
                  <CalendarCheck className="h-4 w-4" />
                  Xem chi tiết
                </button>
                {canCancelBooking(featuredBooking, nowMs) && (
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={() => setCancelTarget(featuredBooking)}
                  >
                    Hủy lịch
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="empty-state flex-1 py-10">
              <div className="icon-tile">
                <CalendarDays className="h-6 w-6" />
              </div>
              <h3>Chưa có lịch đặt sắp tới</h3>
              <p className="text-sm">
                Chọn một phòng học và khung giờ phù hợp để lên lịch học nhóm.
              </p>
              <Link href="/rooms" className="btn">
                <Plus className="h-4 w-4" />
                Đặt phòng mới
              </Link>
            </div>
          )}
        </article>

        {/* Interactive Monthly Calendar */}
        <article className="panel bk-calendar">
          <div className="bk-calendar-head">
            <div>
              <h2>
                Tháng {calMonth}, {calYear}
              </h2>
              <button
                type="button"
                className="text-btn text-xs"
                onClick={() => {
                  setMonthKey(todayKey.slice(0, 7));
                  setSelectedDay(todayKey);
                  setTab("ALL");
                  setPage(1);
                }}
              >
                Hôm nay
              </button>
            </div>
            <div className="bk-cal-nav">
              <button
                type="button"
                aria-label="Tháng trước"
                onClick={() => setMonthKey((m) => shiftMonth(m, -1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Tháng sau"
                onClick={() => setMonthKey((m) => shiftMonth(m, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="bk-cal-grid">
            {WEEKDAYS.map((w) => (
              <span key={w} className="bk-weekday">
                {w}
              </span>
            ))}
            {calendarCells.map((cell) => {
              const chosen = selectedDay === cell.dayKey;
              return (
                <button
                  key={cell.dayKey}
                  type="button"
                  aria-pressed={chosen}
                  aria-label={`${formatVietnamFullDate(cell.dayKey)}${
                    cell.count > 0 ? `, ${cell.count} lịch đặt` : ""
                  }`}
                  className={`bk-calday ${!cell.inMonth ? "outside" : ""} ${
                    cell.isToday ? "today" : ""
                  } ${chosen ? "chosen" : ""}`}
                  onClick={() => {
                    setSelectedDay((prev) =>
                      prev === cell.dayKey ? "" : cell.dayKey,
                    );
                    setMonthKey(cell.dayKey.slice(0, 7));
                    setTab("ALL");
                    setPage(1);
                  }}
                >
                  {Number(cell.dayKey.slice(-2))}
                  {cell.count > 0 && (
                    <i
                      className={
                        cell.hasUpcoming ? "bk-dot-up" : "bk-dot-past"
                      }
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="bk-cal-legend">
            <span>
              <i className="bk-dot-up" />
              Sắp tới
            </span>
            <span>
              <i className="bk-dot-past" />
              Lịch sử
            </span>
            <span className="ml-auto">Chọn ngày để lọc</span>
          </div>
        </article>
      </section>

      {/* Bookings History Table */}
      <section className="panel bk-history">
        <div className="bk-history-head">
          <div>
            <h2>Danh sách lịch đặt</h2>
            <span className="bk-count">{filtered.length} lượt đặt</span>
          </div>

          <div className="bk-tools">
            <label className="my-search">
              <Search className="h-4 w-4 shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm phòng, trạng thái..."
                aria-label="Tìm lịch đặt"
              />
            </label>

            <label className="my-select">
              <select
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value as "recent" | "new" | "old");
                  setPage(1);
                }}
                aria-label="Sắp xếp lịch đặt"
              >
                <option value="recent">Sắp tới trước</option>
                <option value="new">Mới nhất</option>
                <option value="old">Cũ nhất</option>
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>

        <div className="bk-tabs" aria-label="Lọc theo trạng thái">
          {TABS.filter(
            (t) =>
              t.key !== "PENDING" ||
              (tabCounts.PENDING || 0) > 0 ||
              tab === "PENDING",
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={tab === t.key}
              onClick={() => {
                setTab(t.key);
                setPage(1);
              }}
            >
              {t.label}
              <span>{tabCounts[t.key] || 0}</span>
            </button>
          ))}
        </div>

        {selectedDay && (
          <div className="bk-active-day">
            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4" />
              Đang lọc ngày: {formatVietnamFullDate(selectedDay)}
            </span>
            <button
              type="button"
              aria-label="Bỏ lọc ngày"
              onClick={() => {
                setSelectedDay("");
                setPage(1);
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {visible.length === 0 ? (
          <div className="empty-state py-14">
            <div className="icon-tile">
              {bookings.length > 0 ? (
                <Search className="h-6 w-6" />
              ) : (
                <CalendarDays className="h-6 w-6" />
              )}
            </div>
            <h3>
              {bookings.length === 0
                ? "Bạn chưa có lịch đặt phòng nào"
                : "Không có lịch đặt phù hợp"}
            </h3>
            <p className="text-sm">
              {bookings.length === 0
                ? "Tìm phòng học và chọn khung giờ phù hợp cho buổi học nhóm tiếp theo."
                : "Thử thay đổi ngày, trạng thái hoặc từ khóa tìm kiếm."}
            </p>
            {bookings.length === 0 ? (
              <Link href="/rooms" className="btn">
                <Plus className="h-4 w-4" />
                Đặt phòng mới
              </Link>
            ) : (
              <button
                type="button"
                className="btn secondary"
                onClick={resetFilters}
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="my-table-scroll">
              <table className="my-table">
                <thead>
                  <tr>
                    <th scope="col">Phòng học</th>
                    <th scope="col">Ngày học</th>
                    <th scope="col">Khung giờ</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col" className="text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((b) => {
                    const st = deriveBookingState(b, nowMs);
                    const cancellable = canCancelBooking(b, nowMs);
                    return (
                      <tr key={b.id}>
                        <td>
                          <button
                            type="button"
                            className="my-name"
                            onClick={() => setDetailBooking(b)}
                          >
                            <span className="bk-row-thumb">
                              <img
                                src={getRoomImageSrc(b.roomCapacity)}
                                alt={`Phòng ${b.roomName}`}
                              />
                            </span>
                            <span className="my-name-copy">
                              <strong>Phòng {b.roomName}</strong>
                              <small>
                                {getRoomTypeLabel(b.roomCapacity)} ·{" "}
                                {b.roomCapacity} người
                              </small>
                            </span>
                          </button>
                        </td>
                        <td>
                          <strong className="block text-sm">
                            {formatVietnamShortDate(b.startTime)}
                          </strong>
                          <small className="capitalize">
                            {formatVietnamWeekday(b.dateKey, "long")}
                          </small>
                        </td>
                        <td>
                          <strong className="block text-sm tabular-nums">
                            {formatVietnamTime(b.startTime)} –{" "}
                            {formatVietnamTime(b.endTime)}
                          </strong>
                          <small>{getDurationMinutes(b)} phút</small>
                        </td>
                        <td>
                          <BookingStateBadge state={st} />
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              className="my-detail-btn"
                              onClick={() => setDetailBooking(b)}
                            >
                              Chi tiết
                            </button>
                            {cancellable && (
                              <button
                                type="button"
                                className="bk-row-cancel"
                                title="Hủy lịch đặt"
                                aria-label={`Hủy lịch Phòng ${b.roomName}`}
                                onClick={() => setCancelTarget(b)}
                              >
                                <X className="h-4 w-4" />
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

            <footer className="my-table-footer">
              <span>
                Hiển thị {start + 1}–{Math.min(start + PAGE_SIZE, filtered.length)}{" "}
                / {filtered.length} lượt đặt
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

      {/* Policy & Real No-Show Counter */}
      <section className="panel bk-policy">
        <div className="bk-policy-icon">
          <Info className="h-5 w-5" />
        </div>
        <div className="bk-policy-main">
          <h2>Lưu ý khi sử dụng phòng học</h2>
          <p>
            Thủ thư xác nhận nhận phòng (check-in) trong khung giờ đặt. Nếu quá
            15 phút kể từ giờ bắt đầu mà chưa check-in, lượt đặt sẽ bị xử lý
            vắng mặt (NO_SHOW). Khi đạt 3 lần vắng mặt, tài khoản sẽ bị tạm khóa
            quyền đặt phòng 7 ngày.
          </p>
          {isBanned && userBannedUntil && (
            <p className="mt-2 font-semibold text-[var(--ad-red)]">
              Tài khoản hiện đang bị tạm khóa đặt phòng đến{" "}
              {formatVietnamDateTime(userBannedUntil)}.
            </p>
          )}
        </div>
        <div className="bk-policy-count">
          <strong>{userNoShowCount}</strong>
          <span className="text-xs leading-snug">
            Lượt vắng mặt
            <br />
            tích lũy (tối đa 3)
          </span>
        </div>
      </section>

      {/* Detail Modal */}
      <ModalDialog
        open={Boolean(detailBooking)}
        onClose={() => setDetailBooking(null)}
        title="Chi tiết lịch đặt"
        subtitle="Thông tin lượt đặt phòng học"
        footer={
          detailBooking && (
            <>
              <button
                type="button"
                className="btn secondary"
                onClick={() => setDetailBooking(null)}
              >
                Đóng
              </button>
              {canCancelBooking(detailBooking, nowMs) ? (
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => setCancelTarget(detailBooking)}
                >
                  Hủy lịch đặt
                </button>
              ) : (
                detailBooking.roomAvailable && (
                  <Link
                    href={`/rooms/${detailBooking.roomId}`}
                    className="btn secondary"
                  >
                    <DoorOpen className="h-4 w-4" />
                    Xem phòng học
                  </Link>
                )
              )}
            </>
          )
        }
      >
        {detailBooking && (
          <>
            <div className="bk-detail-head">
              <img
                src={getRoomImageSrc(detailBooking.roomCapacity)}
                alt={`Phòng ${detailBooking.roomName}`}
              />
              <div>
                <BookingStateBadge
                  state={deriveBookingState(detailBooking, nowMs)}
                />
                <h3 className="mt-2 text-xl">
                  Phòng {detailBooking.roomName}
                </h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {getRoomTypeLabel(detailBooking.roomCapacity)} ·{" "}
                  {detailBooking.roomCapacity} người
                </p>
              </div>
            </div>

            <dl className="rv-confirm-dl my-0">
              <div>
                <dt>Ngày sử dụng</dt>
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
                <dt>Thời lượng</dt>
                <dd>{getDurationMinutes(detailBooking)} phút</dd>
              </div>
              <div>
                <dt>Check-in</dt>
                <dd>
                  {detailBooking.status === "CANCELLED_BY_USER"
                    ? "Không áp dụng"
                    : detailBooking.status === "NO_SHOW"
                      ? "Vắng mặt"
                      : detailBooking.checkedInAt
                        ? formatVietnamDateTime(detailBooking.checkedInAt)
                        : "Chưa xác nhận"}
                </dd>
              </div>
            </dl>

            <div className="info-box">
              <Info className="h-4 w-4 shrink-0" />
              <span>{deriveBookingState(detailBooking, nowMs).desc}</span>
            </div>
          </>
        )}
      </ModalDialog>

      {/* Cancel Confirmation Modal */}
      <ModalDialog
        open={Boolean(cancelTarget)}
        onClose={() => !cancelling && setCancelTarget(null)}
        disableClose={cancelling}
        title="Hủy lịch đặt phòng?"
        subtitle="Lượt đặt sẽ được chuyển sang trạng thái Đã hủy."
        footer={
          <>
            <button
              type="button"
              className="btn secondary"
              disabled={cancelling}
              onClick={() => setCancelTarget(null)}
            >
              Giữ lại lịch
            </button>
            <button
              type="button"
              className="btn danger"
              disabled={cancelling}
              onClick={handleConfirmCancel}
            >
              {cancelling ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang hủy...
                </>
              ) : (
                "Xác nhận hủy lịch"
              )}
            </button>
          </>
        }
      >
        {cancelTarget && (
          <>
            <div className="rounded-xl bg-[var(--bg)] p-4">
              <strong className="block text-lg">
                Phòng {cancelTarget.roomName}
              </strong>
              <span className="mt-1 block text-sm text-[var(--muted)]">
                {formatVietnamShortDate(cancelTarget.startTime)} ·{" "}
                {formatVietnamTime(cancelTarget.startTime)} –{" "}
                {formatVietnamTime(cancelTarget.endTime)}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              Sau khi hủy, khung giờ này sẽ được giải phóng để sinh viên khác có
              thể đặt phòng. Thao tác này không thể hoàn tác.
            </p>
          </>
        )}
      </ModalDialog>
    </div>
  );
}
