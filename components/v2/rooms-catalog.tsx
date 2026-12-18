"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Info,
  Search,
  Users,
} from "lucide-react";

import {
  addDaysToKey,
  buildVietnamIso,
  formatVietnamFullDate,
  getMinutesInVietnam,
  getRoomImageSrc,
  getRoomTypeLabel,
  getVietnamDateKey,
  minutesToTimeString,
  normalizeVietnamese,
} from "@/lib/ui-helpers";

export type CatalogRoom = {
  id: string;
  name: string;
  capacity: number;
  isAvailable: boolean;
};

export type CatalogBusySlot = {
  roomId: string;
  startTime: string;
  endTime: string;
};

type RoomsCatalogProps = {
  rooms: CatalogRoom[];
  busySlots: CatalogBusySlot[];
  todayKey: string;
  serverNowMs: number;
};

const ROOM_OPEN = 7 * 60; // 07:00
const ROOM_CLOSE = 21 * 60; // 21:00
const MAX_ADVANCE_DAYS = 2;

export function RoomsCatalog({
  rooms,
  busySlots,
  todayKey,
  serverNowMs,
}: RoomsCatalogProps) {
  const maxDayKey = addDaysToKey(todayKey, MAX_ADVANCE_DAYS);

  const [nowMs, setNowMs] = useState(serverNowMs);
  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [query, setQuery] = useState("");
  const [capacityFilter, setCapacityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const busyByRoomAndDay = useMemo(() => {
    const map = new Map<string, Array<{ from: number; to: number }>>();
    for (const slot of busySlots) {
      const startDay = getVietnamDateKey(slot.startTime);
      const endDay = getVietnamDateKey(slot.endTime);
      const from = getMinutesInVietnam(slot.startTime);
      const to =
        endDay === startDay ? getMinutesInVietnam(slot.endTime) : ROOM_CLOSE;
      const key = `${slot.roomId}::${startDay}`;
      const arr = map.get(key) || [];
      arr.push({ from, to });
      map.set(key, arr);
    }
    return map;
  }, [busySlots]);

  function getFirstAvailableSlot(room: CatalogRoom, dayKey: string): number | null {
    if (!room.isAvailable) return null;
    const maxMs = nowMs + MAX_ADVANCE_DAYS * 24 * 60 * 60 * 1000;
    const busy = busyByRoomAndDay.get(`${room.id}::${dayKey}`) || [];

    for (let start = ROOM_OPEN; start + 60 <= ROOM_CLOSE; start += 15) {
      const startMs = new Date(buildVietnamIso(dayKey, start)).getTime();
      if (startMs <= nowMs || startMs > maxMs) continue;
      const end = start + 60;
      const conflict = busy.some((b) => start < b.to && end > b.from);
      if (!conflict) return start;
    }
    return null;
  }

  const enrichedRooms = useMemo(() => {
    return rooms.map((room) => {
      const firstSlot = getFirstAvailableSlot(room, selectedDay);
      return {
        ...room,
        firstSlot,
        hasFreeSlot: firstSlot !== null,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms, selectedDay, busyByRoomAndDay, nowMs]);

  const openCount = rooms.filter((r) => r.isAvailable).length;
  const freeCount = enrichedRooms.filter((r) => r.hasFreeSlot).length;

  const filteredRooms = useMemo(() => {
    const terms = normalizeVietnamese(query).split(/\s+/).filter(Boolean);
    return enrichedRooms.filter((room) => {
      if (terms.length > 0) {
        const hay = normalizeVietnamese(
          `Phòng ${room.name} ${getRoomTypeLabel(room.capacity)} ${room.capacity}`,
        );
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      if (
        capacityFilter !== "all" &&
        room.capacity < Number(capacityFilter)
      ) {
        return false;
      }
      if (statusFilter === "free" && !room.hasFreeSlot) return false;
      if (statusFilter === "open" && !room.isAvailable) return false;
      if (statusFilter === "closed" && room.isAvailable) return false;
      return true;
    });
  }, [enrichedRooms, query, capacityFilter, statusFilter]);

  function resetFilters() {
    setQuery("");
    setSelectedDay(todayKey);
    setCapacityFilter("all");
    setStatusFilter("all");
  }

  return (
    <div>
      {/* Hero Banner with Room Photo */}
      <section className="rv-hero">
        <div className="rv-hero-image" aria-hidden="true">
          <img
            src="/images/rooms/room-medium.webp"
            alt="Không gian phòng học nhóm SmartUniLib"
          />
        </div>

        <div className="rv-hero-copy">
          <h1>Không gian học tập của bạn</h1>
          <p>
            Tìm phòng thảo luận, học nhóm và chọn khung giờ 15–120 phút phù hợp
            với lịch học thực tế.
          </p>
          <div className="rv-hero-stats">
            <span>
              <strong>{openCount}</strong> phòng đang mở
            </span>
            <span>
              <strong>{freeCount}</strong> phòng còn giờ trống
            </span>
          </div>
        </div>

        <Link href="/bookings" className="rv-hero-bookings btn secondary">
          <CalendarDays className="h-4 w-4" />
          Lịch đặt của tôi
        </Link>
      </section>

      {/* Filter Toolbar (4 clean columns — no fake Building/Area filter) */}
      <section className="panel rv-filter">
        <div className="rv-filter-grid">
          <label className="rv-select rv-search">
            <span>Tìm phòng học</span>
            <span className="rv-select-inner">
              <Search className="h-4 w-4" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tên phòng, loại phòng..."
                aria-label="Tìm phòng học"
              />
            </span>
          </label>

          <label className="rv-select">
            <span>Ngày học</span>
            <span className="rv-select-inner">
              <input
                type="date"
                min={todayKey}
                max={maxDayKey}
                value={selectedDay}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && val >= todayKey && val <= maxDayKey) {
                    setSelectedDay(val);
                  }
                }}
                aria-label="Chọn ngày học"
              />
            </span>
          </label>

          <label className="rv-select">
            <span>Sức chứa</span>
            <span className="rv-select-inner">
              <select
                value={capacityFilter}
                onChange={(e) => setCapacityFilter(e.target.value)}
                aria-label="Lọc theo sức chứa"
              >
                <option value="all">Tất cả</option>
                <option value="4">Từ 4 người</option>
                <option value="6">Từ 6 người</option>
                <option value="8">Từ 8 người</option>
                <option value="10">Từ 10 người</option>
                <option value="12">Từ 12 người</option>
              </select>
              <ChevronDown />
            </span>
          </label>

          <label className="rv-select">
            <span>Trạng thái</span>
            <span className="rv-select-inner">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Lọc theo trạng thái phòng"
              >
                <option value="all">Tất cả</option>
                <option value="free">Còn giờ trống</option>
                <option value="open">Đang mở</option>
                <option value="closed">Tạm đóng</option>
              </select>
              <ChevronDown />
            </span>
          </label>
        </div>

        <div className="rv-filter-foot">
          <span>
            <Info className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            Khung trống gợi ý tính theo lượt 60 phút từ dữ liệu lịch đặt thực tế
            · Đặt trước tối đa 2 ngày.
          </span>
          <button type="button" className="text-btn" onClick={resetFilters}>
            Đặt lại bộ lọc
          </button>
        </div>
      </section>

      {/* Results Header */}
      <div className="rv-results-head">
        <div>
          <h2>Danh sách phòng học</h2>
          <span className="rv-count">{filteredRooms.length} phòng</span>
        </div>
        <span className="rv-date-result">
          <CalendarDays className="h-4 w-4 text-[var(--accent)]" />
          {formatVietnamFullDate(selectedDay)}
        </span>
      </div>

      {/* Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="panel empty-state py-14">
          <div className="icon-tile">
            <Search className="h-6 w-6" />
          </div>
          <h3>Không tìm thấy phòng phù hợp</h3>
          <p className="text-sm">
            Hãy thử thay đổi từ khóa, ngày học hoặc tiêu chí sức chứa.
          </p>
          <button type="button" className="btn secondary" onClick={resetFilters}>
            Xóa bộ lọc
          </button>
        </div>
      ) : (
        <div className="rv-grid">
          {filteredRooms.map((room) => {
            const stateClass = !room.isAvailable
              ? "closed"
              : room.hasFreeSlot
                ? "free"
                : "busy";
            const stateText = !room.isAvailable
              ? "Tạm đóng"
              : room.hasFreeSlot
                ? "Có khung giờ trống"
                : "Hết khung 60 phút";

            return (
              <article key={room.id} className="panel rv-card">
                {room.isAvailable ? (
                  <Link
                    href={`/rooms/${room.id}`}
                    className="rv-card-image"
                    aria-label={`Xem chi tiết Phòng ${room.name}`}
                  >
                    <img
                      src={getRoomImageSrc(room.capacity)}
                      alt={`Không gian Phòng ${room.name}`}
                      loading="lazy"
                    />
                    <span className={`rv-photo-badge rv-state-${stateClass}`}>
                      {stateClass === "free" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Clock3 className="h-3.5 w-3.5" />
                      )}
                      {stateText}
                    </span>
                  </Link>
                ) : (
                  <div className="rv-card-image">
                    <img
                      src={getRoomImageSrc(room.capacity)}
                      alt={`Không gian Phòng ${room.name}`}
                      loading="lazy"
                    />
                    <span className="rv-photo-badge rv-state-closed">
                      <Info className="h-3.5 w-3.5" />
                      Tạm đóng
                    </span>
                  </div>
                )}

                <div className="rv-card-main">
                  <div className="rv-card-heading">
                    <div>
                      <span className="rv-type">
                        {getRoomTypeLabel(room.capacity)}
                      </span>
                      <h2>
                        {room.isAvailable ? (
                          <Link href={`/rooms/${room.id}`}>
                            Phòng {room.name}
                          </Link>
                        ) : (
                          <span>Phòng {room.name}</span>
                        )}
                      </h2>
                    </div>

                    <span className="rv-cap">
                      <Users className="h-4 w-4" />
                      {room.capacity} người
                    </span>
                  </div>

                  <div className="rv-amenities">
                    <span>
                      <Clock3 className="h-3.5 w-3.5" />
                      07:00 – 21:00
                    </span>
                    <span>
                      <CalendarDays className="h-3.5 w-3.5" />
                      15 – 120 phút / lượt
                    </span>
                  </div>

                  <div className="rv-card-footer">
                    <div className="rv-next">
                      <small>
                        {room.isAvailable
                          ? "Khung trống gần nhất (60 phút)"
                          : "Trạng thái"}
                      </small>
                      <strong>
                        {room.firstSlot !== null
                          ? `${minutesToTimeString(room.firstSlot)} – ${minutesToTimeString(room.firstSlot + 60)}`
                          : room.isAvailable
                            ? "Không còn khung 60 phút"
                            : "Không nhận đặt lịch"}
                      </strong>
                    </div>

                    {room.isAvailable ? (
                      <Link href={`/rooms/${room.id}`} className="btn">
                        <CalendarDays className="h-4 w-4" />
                        Chọn phòng
                      </Link>
                    ) : (
                      <button type="button" className="btn secondary" disabled>
                        Tạm đóng
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
