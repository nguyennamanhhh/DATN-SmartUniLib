export const VIETNAM_TZ = "Asia/Ho_Chi_Minh";
export const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

export function getVietnamDateKey(date: Date | string = new Date()): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: VIETNAM_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function addDaysToKey(dayKey: string, n: number): string {
  const d = new Date(`${dayKey}T12:00:00+07:00`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function formatVietnamFullDate(date: Date | string): string {
  const d =
    typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(`${date}T12:00:00+07:00`)
      : new Date(date);
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VIETNAM_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

export function formatVietnamShortDate(date: Date | string): string {
  const d =
    typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(`${date}T12:00:00+07:00`)
      : new Date(date);
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VIETNAM_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatVietnamWeekday(
  date: Date | string,
  style: "long" | "short" = "long",
): string {
  const d =
    typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(`${date}T12:00:00+07:00`)
      : new Date(date);
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VIETNAM_TZ,
    weekday: style,
  }).format(d);
}

export function formatVietnamTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VIETNAM_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatVietnamDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VIETNAM_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || bytes < 0) {
    return "Chưa rõ";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function normalizeVietnamese(value: string): string {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "d")
    .trim();
}

export function getDocumentCategory(title: string): string {
  const trimmed = title.trim();
  const known = ["Giáo trình", "Bài tập", "Đề cương", "Chuyên đề"];
  const found = known.find((prefix) =>
    trimmed.toLowerCase().startsWith(prefix.toLowerCase()),
  );
  return found || "Tài liệu";
}

export function getDocumentShortCoverTitle(title: string): string {
  return title
    .trim()
    .replace(
      /^(Giáo trình|Bài tập|Đề cương|Tổng hợp kiến thức|Tài liệu|Chuyên đề)\s+/i,
      "",
    );
}

const KNOWN_SUBJECT_CODES = [
  "IT201",
  "IT204",
  "IT203",
  "IT305",
  "IT306",
  "MATH201",
];

export function getSubjectColorIndex(subjectCode: string): number {
  const code = String(subjectCode || "")
    .trim()
    .toUpperCase();
  if (!code) return 0;
  const knownIdx = KNOWN_SUBJECT_CODES.indexOf(code);
  if (knownIdx >= 0) return knownIdx % 6;
  const sum = Array.from(code).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return sum % 6;
}

export function getRoomTypeLabel(capacity: number): string {
  if (capacity <= 4) return "Phòng nhóm nhỏ";
  if (capacity <= 8) return "Phòng thảo luận";
  return "Phòng học nhóm lớn";
}

export function getRoomImageSrc(capacity: number): string {
  if (capacity <= 4) return "/images/rooms/room-compact.webp";
  if (capacity <= 6) return "/images/rooms/room-small.webp";
  if (capacity <= 8) return "/images/rooms/room-medium.webp";
  return "/images/rooms/room-large.webp";
}

export function getInitials(nameOrEmail: string | null | undefined): string {
  const cleaned = (nameOrEmail || "SV").trim();
  if (!cleaned) return "SV";
  if (cleaned.includes("@")) {
    return cleaned.slice(0, 2).toUpperCase();
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatCopyrightType(type: string): string {
  switch (type) {
    case "SELF_CREATED":
      return "Tài liệu tự biên soạn";
    case "AUTHOR_PERMISSION":
      return "Có sự cho phép của tác giả";
    case "OPEN_SOURCE":
      return "Nguồn mở";
    default:
      return type;
  }
}

export function getMinutesInVietnam(date: Date | string): number {
  const d = typeof date === "string" ? new Date(date) : date;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: VIETNAM_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(d)
    .split(":")
    .map(Number);
  return parts[0] * 60 + parts[1];
}

export function minutesToTimeString(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function buildVietnamIso(dayKey: string, mins: number): string {
  const time = minutesToTimeString(mins);
  return `${dayKey}T${time}:00+07:00`;
}
