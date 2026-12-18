"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Info,
  Loader2,
  Moon,
  Sun,
  Users,
} from "lucide-react";

import { ModalDialog } from "@/components/v2/modal-dialog";
import { useToast } from "@/components/v2/toast-provider";
import {
  addDaysToKey,
  buildVietnamIso,
  formatVietnamDateTime,
  formatVietnamFullDate,
  formatVietnamShortDate,
  formatVietnamWeekday,
  getMinutesInVietnam,
  getRoomImageSrc,
  getRoomTypeLabel,
  getVietnamDateKey,
  minutesToTimeString,
} from "@/lib/ui-helpers";

export type RoomDetailBookingSlot = {
  startTime: string;
  endTime: string;
  isOwn: boolean;
};

type RoomBookingSchedulerProps = {
  room: {
    id: string;
    name: string;
    capacity: number;
    isAvailable: boolean;
  };
  todayKey: string;
  serverNowMs: number;
  existingBookings: RoomDetailBookingSlot[];
  userBannedUntil: string | null;
};

const ROOM_OPEN = 7 * 60; // 07:00
const ROOM_CLOSE = 21 * 60; // 21:00
const MAX_ADVANCE_DAYS = 2;
const DURATIONS = [15, 30, 45, 60, 75, 90, 105, 120] as const;

const PERIODS = [
  { id: 0, label: "Buổi sáng", from: 7 * 60, to: 12 * 60, icon: Sun },
  { id: 1, label: "Buổi chiều", from: 12 * 60, to: 17 * 60, icon: Sun },
  { id: 2, label: "Buổi tối", from: 17 * 60, to: 21 * 60, icon: Moon },
] as const;

export function RoomBookingScheduler({
  room,
  todayKey,
  serverNowMs,
  existingBookings,
  userBannedUntil,
}: RoomBookingSchedulerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const allowedDays = useMemo(
    () => [todayKey, addDaysToKey(todayKey, 1), addDaysToKey(todayKey, 2)],
    [todayKey],
  );

  const [nowMs, setNowMs] = useState(serverNowMs);
  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [duration, setDuration] = useState<number>(60);
  const [periodIndex, setPeriodIndex] = useState<number>(0);
  const [selectedStart, setSelectedStart] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successInfo, setSuccessInfo] = useState<{
    day: string;
    start: string;
    end: string;
  } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const isBanned =
    userBannedUntil !== null &&
    new Date(userBannedUntil).getTime() > nowMs;

  // Busy ranges on selectedDay (in minutes from 00:00 Vietnam time)
  const dayBusyRanges = useMemo(() => {
    const ranges: Array<{ from: number; to: number; isOwn: boolean }> = [];
    for (const b of existingBookings) {
      const startDay = getVietnamDateKey(b.startTime);
      const endDay = getVietnamDateKey(b.endTime);
      if (startDay !== selectedDay && endDay !== selectedDay) continue;
      const from =
        startDay === selectedDay ? getMinutesInVietnam(b.startTime) : 0;
      const to =
        endDay === selectedDay ? getMinutesInVietnam(b.endTime) : 24 * 60;
      if (to > from) {
        ranges.push({ from, to, isOwn: b.isOwn });
      }
    }
    return ranges;
  }, [existingBookings, selectedDay]);

  function validateRange(dayKey: string, startMin: number, dur: number): string {
    if (!room.isAvailable) return "Phòng hiện không khả dụng.";
    if (isBanned) return "Tài khoản đang bị tạm khóa quyền đặt phòng.";
    if (startMin < ROOM_OPEN || startMin + dur > ROOM_CLOSE) {
      return "Khung giờ phải nằm trong giờ mở cửa 07:00 – 21:00.";
    }
    const startMs = new Date(buildVietnamIso(dayKey, startMin)).getTime();
    const maxMs = nowMs + MAX_ADVANCE_DAYS * 24 * 60 * 60 * 1000;
    if (startMs <= nowMs) return "Không thể đặt khung giờ trong quá khứ.";
    if (startMs > maxMs) return "Chỉ được đặt phòng trước tối đa 2 ngày.";

    const conflict = dayBusyRanges.some(
      (b) => startMin < b.to && startMin + dur > b.from,
    );
    if (conflict) return "Khung giờ này bị trùng với lịch đặt khác.";
    return "";
  }

  function getSlotState(
    startMin: number,
  ): "free" | "busy" | "own" | "past" | "blocked" | "closed" {
    if (!room.isAvailable) return "closed";
    const startMs = new Date(buildVietnamIso(selectedDay, startMin)).getTime();
    const maxMs = nowMs + MAX_ADVANCE_DAYS * 24 * 60 * 60 * 1000;
    if (startMs <= nowMs || startMs > maxMs) return "past";
    const hit = dayBusyRanges.find(
      (b) => startMin >= b.from && startMin < b.to,
    );
    if (hit) return hit.isOwn ? "own" : "busy";
    if (validateRange(selectedDay, startMin, duration)) return "blocked";
    return "free";
  }

  const freeSlotsCount = useMemo(() => {
    let count = 0;
    for (let m = ROOM_OPEN; m + duration <= ROOM_CLOSE; m += 15) {
      if (!validateRange(selectedDay, m, duration)) count++;
    }
    return count;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDay, duration, dayBusyRanges, isBanned]);

  const isSelectionValid =
    selectedStart !== null &&
    !validateRange(selectedDay, selectedStart, duration);

  const activePeriod = PERIODS[periodIndex];
  const periodSlots = useMemo(() => {
    const arr: number[] = [];
    for (let m = activePeriod.from; m < activePeriod.to; m += 15) {
      arr.push(m);
    }
    return arr;
  }, [activePeriod]);

  const timelineSegments = useMemo(() => {
    const total = (ROOM_CLOSE - ROOM_OPEN) / 15;
    const maxMs = nowMs + MAX_ADVANCE_DAYS * 24 * 60 * 60 * 1000;

    return Array.from({ length: total }, (_, i) => {
      const m = ROOM_OPEN + i * 15;
      const hit = dayBusyRanges.find((b) => m >= b.from && m < b.to);
      const startMs = new Date(buildVietnamIso(selectedDay, m)).getTime();
      const unavailable = !room.isAvailable || startMs <= nowMs || startMs > maxMs;

      let state = "free";
      let title = "Còn trống";
      if (hit) {
        state = hit.isOwn ? "own" : "busy";
        title = hit.isOwn ? "Lịch của bạn" : "Đã có người đặt";
      } else if (unavailable) {
        state = "past";
        title = "Không khả dụng";
      } else if (
        selectedStart !== null &&
        m >= selectedStart &&
        m < selectedStart + duration
      ) {
        state = "picked";
        title = "Đang chọn";
      }

      return {
        m,
        state,
        label: `${minutesToTimeString(m)}–${minutesToTimeString(m + 15)} · ${title}`,
      };
    });
  }, [dayBusyRanges, duration, nowMs, room.isAvailable, selectedDay, selectedStart]);

  async function handleCommitBooking() {
    if (!isSelectionValid || selectedStart === null || submitting) return;

    const startIso = new Date(
      buildVietnamIso(selectedDay, selectedStart),
    ).toISOString();
    const endIso = new Date(
      buildVietnamIso(selectedDay, selectedStart + duration),
    ).toISOString();

    try {
      setSubmitting(true);
      setErrorMessage("");

      const response = await fetch(
        `/api/rooms/${encodeURIComponent(room.id)}/book`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startTime: startIso,
            endTime: endIso,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Không thể đặt phòng");
      }

      setConfirmOpen(false);
      setSuccessInfo({
        day: selectedDay,
        start: minutesToTimeString(selectedStart),
        end: minutesToTimeString(selectedStart + duration),
      });
      setSelectedStart(null);
      showToast(`Đặt Phòng ${room.name} thành công!`);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra";
      setConfirmOpen(false);
      setErrorMessage(msg);
      showToast(msg, "error");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {/* Top Back Navigation */}
      <div className="rv-detail-nav">
        <Link href="/rooms" className="rv-back">
          <ChevronLeft className="h-4 w-4" />
          Danh sách phòng học
        </Link>
        <Link href="/bookings" className="btn secondary">
          <CalendarDays className="h-4 w-4" />
          Lịch đặt của tôi
        </Link>
      </div>

      {/* Ban Warning Banner */}
      {isBanned && userBannedUntil && (
        <div className="ad-notice ad-red mb-5" role="alert">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <strong>Tài khoản đang bị tạm khóa quyền đặt phòng</strong>
            <p className="mt-1">
              Bạn không thể tạo lịch mới cho đến{" "}
              <strong>{formatVietnamDateTime(userBannedUntil)}</strong> do vượt
              quá số lần vắng mặt (No-show) theo quy định.
            </p>
          </div>
        </div>
      )}

      {/* Room Detail Hero Card */}
      <section className="panel rv-detail-hero">
        <div className="rv-detail-photo">
          <img
            src={getRoomImageSrc(room.capacity)}
            alt={`Không gian Phòng ${room.name}`}
          />
          <span>Không gian học tập</span>
        </div>

        <div className="rv-detail-info">
          <div className="rv-detail-tags">
            <span className="rv-chip rv-state-type">
              {getRoomTypeLabel(room.capacity)}
            </span>
            <span className="rv-chip rv-state-free">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Đang mở đặt lịch
            </span>
          </div>

          <h1>Phòng {room.name}</h1>

          <p className="rv-detail-desc">
            Không gian yên tĩnh dành cho sinh viên học nhóm, trao đổi bài tập và
            chuẩn bị bài thuyết trình tại thư viện.
          </p>

          <div className="rv-facts">
            <div>
              <span>
                <Users className="h-5 w-5" />
              </span>
              <div>
                <small>Sức chứa</small>
                <strong>{room.capacity} người</strong>
              </div>
            </div>
            <div>
              <span>
                <Clock3 className="h-5 w-5" />
              </span>
              <div>
                <small>Thời lượng / lượt</small>
                <strong>15 – 120 phút</strong>
              </div>
            </div>
            <div>
              <span>
                <CalendarDays className="h-5 w-5" />
              </span>
              <div>
                <small>Đặt trước tối đa</small>
                <strong>2 ngày (48 giờ)</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Interactive Booking Section */}
      <section className="rv-book-layout">
        <article className="panel rv-book-panel">
          <div className="rv-book-head">
            <div>
              <h2>Chọn thời gian học</h2>
              <p>Chọn ngày, thời lượng và khung giờ bắt đầu còn trống.</p>
            </div>
          </div>

          {/* 3 Allowed Days (Today, Tomorrow, Day+2 — exact MAX_ADVANCE_DAYS=2) */}
          <div className="rv-days" role="group" aria-label="Chọn ngày đặt phòng">
            {allowedDays.map((dayKey, index) => {
              const picked = dayKey === selectedDay;
              const topLabel =
                index === 0
                  ? "Hôm nay"
                  : index === 1
                    ? "Ngày mai"
                    : formatVietnamWeekday(dayKey, "short");
              return (
                <button
                  key={dayKey}
                  type="button"
                  aria-pressed={picked}
                  className={`rv-day ${picked ? "rv-state-picked" : ""}`}
                  onClick={() => {
                    setSelectedDay(dayKey);
                    setSelectedStart(null);
                    setErrorMessage("");
                  }}
                >
                  <small>{topLabel}</small>
                  <strong>{dayKey.slice(8, 10)}</strong>
                  <span>Thg {Number(dayKey.slice(5, 7))}</span>
                </button>
              );
            })}
          </div>

          {/* Real-time Room Usage Timeline */}
          <div className="rv-section">
            <div className="rv-section-heading">
              <h3>Lịch sử dụng phòng</h3>
              <span>{formatVietnamShortDate(selectedDay)}</span>
            </div>

            <div className="rv-time-axis" aria-hidden="true">
              <span style={{ left: "0%" }}>07:00</span>
              <span style={{ left: "21.4286%" }}>10:00</span>
              <span style={{ left: "42.8571%" }}>13:00</span>
              <span style={{ left: "64.2857%" }}>16:00</span>
              <span style={{ left: "85.7143%" }}>19:00</span>
              <span style={{ left: "100%" }}>21:00</span>
            </div>

            <div
              className="rv-track"
              aria-label="Thanh trạng thái phòng từ 07:00 đến 21:00"
            >
              {timelineSegments.map((seg) => (
                <span
                  key={seg.m}
                  className={`rv-state-${seg.state}`}
                  title={seg.label}
                />
              ))}
            </div>

            <div className="rv-legend">
              <span>
                <i className="rv-state-free" /> Còn trống
              </span>
              <span>
                <i className="rv-state-busy" /> Đã đặt
              </span>
              <span>
                <i className="rv-state-own" /> Lịch của bạn
              </span>
              <span>
                <i className="rv-state-past" /> Không khả dụng
              </span>
              <span>
                <i className="rv-state-picked" /> Đang chọn
              </span>
            </div>
          </div>

          {/* Duration Picker */}
          <div className="rv-section">
            <div className="rv-section-heading">
              <h3>Thời lượng sử dụng</h3>
              <span>15 – 120 phút (bước 15 phút)</span>
            </div>

            <div className="rv-duration">
              {DURATIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  aria-pressed={duration === mins}
                  onClick={() => {
                    setDuration(mins);
                    if (
                      selectedStart !== null &&
                      validateRange(selectedDay, selectedStart, mins)
                    ) {
                      setSelectedStart(null);
                    }
                    setErrorMessage("");
                  }}
                >
                  {mins} phút
                </button>
              ))}
            </div>
          </div>

          {/* Start Time Slots by Period */}
          <div className="rv-section">
            <div className="rv-section-heading">
              <h3>Giờ bắt đầu</h3>
              <span
                className={`rv-chip ${
                  freeSlotsCount > 0 ? "rv-state-free" : "rv-state-busy"
                }`}
              >
                {freeSlotsCount > 0
                  ? `${freeSlotsCount} khung trống`
                  : "Hết khung phù hợp"}
              </span>
            </div>

            <div className="rv-period-tabs" aria-label="Chọn buổi trong ngày">
              {PERIODS.map((p) => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={periodIndex === p.id}
                    onClick={() => setPeriodIndex(p.id)}
                  >
                    <Icon className="h-4 w-4" />
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="rv-slot-grid">
              {periodSlots.map((slotMin) => {
                const state = getSlotState(slotMin);
                const picked = selectedStart === slotMin;
                const titleText =
                  state === "busy"
                    ? "Đã có người đặt"
                    : state === "own"
                      ? "Lịch đặt của bạn"
                      : state === "past"
                        ? "Đã qua hoặc vượt giới hạn 48 giờ"
                        : state === "blocked"
                          ? `Không đủ ${duration} phút liên tục`
                          : `Chọn bắt đầu lúc ${minutesToTimeString(slotMin)}`;

                return (
                  <button
                    key={slotMin}
                    type="button"
                    disabled={state !== "free"}
                    aria-pressed={picked}
                    title={titleText}
                    className={`rv-slot rv-state-${state} ${
                      picked ? "rv-state-picked" : ""
                    }`}
                    onClick={() => {
                      setSelectedStart(slotMin);
                      setErrorMessage("");
                    }}
                  >
                    {minutesToTimeString(slotMin)}
                  </button>
                );
              })}
            </div>

            <p className="mt-3 text-xs text-[var(--muted)]">
              Chọn giờ bắt đầu; hệ thống tự động kiểm tra toàn bộ {duration} phút
              liên tục và xác minh chống trùng lịch trên máy chủ khi gửi.
            </p>
          </div>

          {errorMessage && (
            <p className="up-error mt-4" role="alert">
              {errorMessage}
            </p>
          )}
        </article>

        {/* Sticky Booking Summary & Rules */}
        <aside className="rv-book-aside">
          <article className="panel rv-summary">
            <div className="rv-summary-title">
              <span className="rv-summary-icon">
                <CalendarCheck className="h-5 w-5" />
              </span>
              <h2>Thông tin đặt phòng</h2>
            </div>

            <div className="rv-summary-room">
              <span>Phòng {room.name}</span>
              <small>
                {getRoomTypeLabel(room.capacity)} · {room.capacity} người
              </small>
            </div>

            <dl>
              <div>
                <dt>
                  <CalendarDays className="h-4 w-4" />
                  Ngày sử dụng
                </dt>
                <dd>{formatVietnamShortDate(selectedDay)}</dd>
              </div>
              <div>
                <dt>
                  <Clock3 className="h-4 w-4" />
                  Thời gian
                </dt>
                <dd>
                  {isSelectionValid && selectedStart !== null
                    ? `${minutesToTimeString(selectedStart)} – ${minutesToTimeString(selectedStart + duration)}`
                    : "Chưa chọn"}
                </dd>
              </div>
              <div>
                <dt>
                  <Clock3 className="h-4 w-4" />
                  Thời lượng
                </dt>
                <dd>{duration} phút</dd>
              </div>
            </dl>

            <div
              className={`rv-summary-status ${
                isSelectionValid ? "rv-state-valid" : ""
              }`}
            >
              {isSelectionValid ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <Info className="h-4 w-4 shrink-0" />
              )}
              <span>
                {isSelectionValid
                  ? "Khung giờ hợp lệ, sẵn sàng xác nhận đặt phòng."
                  : "Hãy chọn một khung giờ còn trống để tiếp tục."}
              </span>
            </div>

            <button
              type="button"
              className="btn rv-confirm"
              disabled={!isSelectionValid || isBanned || submitting}
              onClick={() => setConfirmOpen(true)}
            >
              <CalendarCheck className="h-4 w-4" />
              Xác nhận đặt phòng
            </button>

            <p className="mt-2.5 text-center text-xs text-[var(--muted)]">
              Miễn phí cho sinh viên · Xác thực chống trùng lịch tức thì
            </p>
          </article>

          <article className="panel rv-rules">
            <h2>
              <Info className="h-5 w-5 text-[var(--accent)]" />
              Quy định sử dụng phòng
            </h2>
            <ul>
              <li>Mỗi lượt đặt từ 15 đến 120 phút, theo bước 15 phút.</li>
              <li>
                Đặt trước tối đa 2 ngày; tối đa 2 lượt/ngày và 2 lịch tương lai.
              </li>
              <li>
                Đến nhận phòng (check-in) trong 15 phút đầu. Vắng mặt 3 lần sẽ
                bị tạm khóa quyền đặt phòng trong 7 ngày.
              </li>
            </ul>
          </article>
        </aside>
      </section>

      {/* Confirm Booking Modal */}
      <ModalDialog
        open={confirmOpen && isSelectionValid && selectedStart !== null}
        onClose={() => !submitting && setConfirmOpen(false)}
        disableClose={submitting}
        title="Xác nhận đặt phòng"
        subtitle="Vui lòng kiểm tra kỹ thông tin trước khi gửi yêu cầu."
        footer={
          <>
            <button
              type="button"
              className="btn secondary"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
            >
              Quay lại
            </button>
            <button
              type="button"
              className="btn"
              disabled={submitting}
              onClick={handleCommitBooking}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                <>
                  <CalendarCheck className="h-4 w-4" />
                  Đồng ý đặt phòng
                </>
              )}
            </button>
          </>
        }
      >
        {selectedStart !== null && (
          <>
            <div className="rv-confirm-room">
              <img
                src={getRoomImageSrc(room.capacity)}
                alt={`Phòng ${room.name}`}
              />
              <div>
                <h3 className="text-lg">Phòng {room.name}</h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {getRoomTypeLabel(room.capacity)} · {room.capacity} người
                </p>
              </div>
            </div>

            <dl className="rv-confirm-dl">
              <div>
                <dt>Ngày sử dụng</dt>
                <dd>{formatVietnamFullDate(selectedDay)}</dd>
              </div>
              <div>
                <dt>Giờ sử dụng</dt>
                <dd>
                  {minutesToTimeString(selectedStart)} –{" "}
                  {minutesToTimeString(selectedStart + duration)}
                </dd>
              </div>
              <div>
                <dt>Thời lượng</dt>
                <dd>{duration} phút</dd>
              </div>
            </dl>

            <div className="info-box">
              <Info className="h-4 w-4 shrink-0" />
              <span>
                Vui lòng đến quầy thủ thư nhận phòng trong 15 phút đầu. Bạn có
                thể hủy lịch miễn phí trước giờ bắt đầu tại mục Lịch của tôi.
              </span>
            </div>
          </>
        )}
      </ModalDialog>

      {/* Success Modal */}
      <ModalDialog
        open={Boolean(successInfo)}
        onClose={() => setSuccessInfo(null)}
        title="Đặt phòng thành công!"
        subtitle="Lịch đặt phòng đã được ghi nhận vào hệ thống."
        footer={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={() => setSuccessInfo(null)}
            >
              Đóng
            </button>
            <Link href="/bookings" className="btn">
              <CalendarDays className="h-4 w-4" />
              Xem lịch đặt của tôi
            </Link>
          </>
        }
      >
        {successInfo && (
          <>
            <div className="rv-success">
              <span className="rv-success-icon">
                <CheckCircle2 className="h-9 w-9" />
              </span>
              <h3 className="text-2xl">Phòng {room.name}</h3>
              <p className="text-sm text-[var(--muted)]">
                {formatVietnamShortDate(successInfo.day)} · {successInfo.start}{" "}
                – {successInfo.end}
              </p>
              <span className="rv-chip rv-state-free">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đã xác nhận
              </span>
            </div>

            <div className="info-box">
              <Clock3 className="h-4 w-4 shrink-0" />
              <span>
                Vui lòng đến nhận phòng trong 15 phút đầu kể từ giờ bắt đầu để
                tránh bị tính vắng mặt (No-show).
              </span>
            </div>
          </>
        )}
      </ModalDialog>
    </div>
  );
}
