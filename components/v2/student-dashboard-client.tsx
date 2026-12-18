"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Plus,
  Search,
  Users,
} from "lucide-react";

import { CampusCanvas } from "@/components/v2/campus-canvas";
import { DynamicBookCover } from "@/components/v2/book-cover";
import {
  addDaysToKey,
  formatFileSize,
  formatVietnamFullDate,
  formatVietnamShortDate,
  formatVietnamTime,
  getRoomTypeLabel,
  getVietnamDateKey,
} from "@/lib/ui-helpers";

export type DashboardDoc = {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  fileSize: number | null;
};

export type DashboardBooking = {
  id: string;
  roomId: string;
  roomName: string;
  startTime: string;
  endTime: string;
  dateKey: string;
};

export type DashboardRoom = {
  id: string;
  name: string;
  capacity: number;
};

type StudentDashboardClientProps = {
  displayName: string;
  todayKey: string;
  latestDocuments: DashboardDoc[];
  upcomingBookings: DashboardBooking[];
  rooms: DashboardRoom[];
};

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function getMondayOfWeek(dayKey: string): string {
  const d = new Date(`${dayKey}T12:00:00+07:00`);
  const offset = (d.getUTCDay() + 6) % 7;
  return addDaysToKey(dayKey, -offset);
}

export function StudentDashboardClient({
  displayName,
  todayKey,
  latestDocuments,
  upcomingBookings,
  rooms,
}: StudentDashboardClientProps) {
  const router = useRouter();
  const tomorrowKey = addDaysToKey(todayKey, 1);

  const initialDay =
    upcomingBookings.length > 0 ? upcomingBookings[0].dateKey : todayKey;

  const [query, setQuery] = useState("");
  const [selectedDay, setSelectedDay] = useState(initialDay);
  const [weekStart, setWeekStart] = useState(() => getMondayOfWeek(initialDay));

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysToKey(weekStart, i)),
    [weekStart],
  );

  const bookingDaysSet = useMemo(
    () => new Set(upcomingBookings.map((b) => b.dateKey)),
    [upcomingBookings],
  );

  const selectedDayBookings = useMemo(
    () => upcomingBookings.filter((b) => b.dateKey === selectedDay),
    [upcomingBookings, selectedDay],
  );

  const selectedDayLabel =
    selectedDay === todayKey
      ? "Hôm nay"
      : selectedDay === tomorrowKey
        ? "Ngày mai"
        : formatVietnamShortDate(selectedDay);

  const monthNum = Number(selectedDay.slice(5, 7));
  const yearNum = selectedDay.slice(0, 4);

  function shiftWeek(delta: number) {
    const nextDay = addDaysToKey(selectedDay, delta);
    setSelectedDay(nextDay);
    setWeekStart(addDaysToKey(weekStart, delta));
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/documents?q=${encodeURIComponent(q)}` : "/documents");
  }

  const greetingName = displayName.includes("@")
    ? displayName.split("@")[0]
    : displayName;

  return (
    <div>
      {/* Sky Hero Banner + Canvas */}
      <section className="sky">
        <CampusCanvas />
        <div className="intro">
          <div className="date-label">
            <CalendarDays className="h-[17px] w-[17px]" />
            <span>{formatVietnamFullDate(todayKey)}</span>
          </div>
          <h1>Xin chào, {greetingName}!</h1>
          <p>Hôm nay bạn muốn tìm tài liệu học tập gì?</p>

          <form onSubmit={handleSearch}>
            <Search className="h-[18px] w-[18px] shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tên tài liệu, môn học hoặc mã môn..."
              aria-label="Tìm tài liệu"
              maxLength={100}
            />
            <button type="submit" className="btn">
              Tìm kiếm
            </button>
          </form>
        </div>
      </section>

      {/* Two-Column Content: Bookshelf + Weekly Room Agenda */}
      <div className="twocol">
        <section className="panel shelf">
          <div className="skyhead">
            <div>
              <h2>Thư viện mới cập nhật</h2>
              <p className="mt-0.5 text-sm text-[var(--muted)]">
                Các tài liệu học tập đã được kiểm duyệt bản quyền
              </p>
            </div>
            <Link href="/documents" className="text-btn">
              Xem tất cả
            </Link>
          </div>

          {latestDocuments.length === 0 ? (
            <div className="empty-state">
              <div className="icon-tile">
                <BookOpen className="h-5 w-5" />
              </div>
              <h3>Chưa có tài liệu được duyệt</h3>
              <p className="text-sm">
                Tài liệu sẽ hiển thị tại đây sau khi được cán bộ thư viện phê
                duyệt.
              </p>
              <Link href="/documents/upload" className="btn">
                Đóng góp tài liệu
              </Link>
            </div>
          ) : (
            <div className="books">
              {latestDocuments.map((doc) => (
                <article key={doc.id} className="volume">
                  <Link
                    href={`/documents/${doc.id}`}
                    aria-label={doc.title}
                    className="block"
                  >
                    <DynamicBookCover
                      title={doc.title}
                      subjectCode={doc.subjectCode}
                      subjectName={doc.subjectName}
                      variant="shelf"
                    />
                  </Link>
                  <Link href={`/documents/${doc.id}`} className="bookname">
                    {doc.title}
                  </Link>
                  <small>
                    PDF &nbsp;·&nbsp; {formatFileSize(doc.fileSize)}
                  </small>
                </article>
              ))}
            </div>
          )}
        </section>

        <article className="panel agenda">
          <div className="skyhead">
            <h2>Lịch đặt phòng</h2>
            <Link href="/bookings" className="text-btn">
              Xem tất cả
            </Link>
          </div>

          <div className="month">
            <strong>
              Tháng {monthNum}, {yearNum}
            </strong>
            <button
              type="button"
              aria-label="Tuần trước"
              onClick={() => shiftWeek(-7)}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Tuần sau"
              onClick={() => shiftWeek(7)}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="days">
            {weekDays.map((dayKey, i) => {
              const isChosen = selectedDay === dayKey;
              const hasEvent = bookingDaysSet.has(dayKey);
              return (
                <button
                  key={dayKey}
                  type="button"
                  aria-label={formatVietnamShortDate(dayKey)}
                  aria-pressed={isChosen}
                  className={`${isChosen ? "chosen" : ""} ${
                    hasEvent ? "event" : ""
                  }`}
                  onClick={() => setSelectedDay(dayKey)}
                >
                  <small>{WEEKDAYS[i]}</small>
                  <b>{Number(dayKey.slice(8))}</b>
                </button>
              );
            })}
          </div>

          <div className="when">{selectedDayLabel}</div>

          {selectedDayBookings.length > 0 ? (
            selectedDayBookings.map((b) => (
              <Link key={b.id} href="/bookings" className="appt">
                <span className="icon-tile">
                  <DoorOpen className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">Phòng {b.roomName}</strong>
                  <small>
                    {formatVietnamTime(b.startTime)} –{" "}
                    {formatVietnamTime(b.endTime)}
                  </small>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted)]" />
              </Link>
            ))
          ) : (
            <p className="free">Bạn chưa có lịch đặt cho ngày này.</p>
          )}

          <Link href="/rooms" className="btn">
            <Plus className="h-4 w-4" />
            Đặt phòng học
          </Link>
        </article>
      </div>

      {/* Quick Rooms Panel */}
      <article className="panel quick">
        <div className="skyhead">
          <h2>Phòng học nhóm</h2>
          <Link href="/rooms" className="text-btn">
            Xem tất cả
          </Link>
        </div>

        {rooms.length === 0 ? (
          <div className="empty-state py-8">
            <p>Hiện chưa có phòng học nào đang mở đặt lịch.</p>
          </div>
        ) : (
          <div className="room-list">
            {rooms.map((room) => (
              <div key={room.id} className="room-row">
                <div className="room-left">
                  <div className="room-icon">
                    <DoorOpen className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3>Phòng {room.name}</h3>
                    <small>
                      <Users className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {room.capacity} người · {getRoomTypeLabel(room.capacity)}
                      </span>
                    </small>
                  </div>
                </div>
                <div className="room-right">
                  <span className="badge">Đang mở</span>
                  <Link href={`/rooms/${room.id}`} className="btn subtle">
                    Đặt phòng
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}

export { getVietnamDateKey };
