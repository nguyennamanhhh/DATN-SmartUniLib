"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import {
  Bell,
  CalendarCheck,
  DoorOpen,
  FileText,
  Info,
  Library,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
} from "lucide-react";

import { UserSidebar, type StudentShellUser } from "@/components/user-sidebar";
import { ModalDialog } from "@/components/v2/modal-dialog";
import {
  formatVietnamDateTime,
  getInitials,
  getRoomTypeLabel,
  normalizeVietnamese,
} from "@/lib/ui-helpers";

type QuickDoc = {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
};

type QuickRoom = {
  id: string;
  name: string;
  capacity: number;
};

type UserLayoutShellProps = {
  children: React.ReactNode;
  user: StudentShellUser;
  upcomingBookingsCount: number;
  approvedDocsCount: number;
  quickDocs: QuickDoc[];
  quickRooms: QuickRoom[];
};

function getPageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Tổng quan";
  if (pathname === "/documents") return "Thư viện số";
  if (pathname === "/documents/upload") return "Đăng tải tài liệu";
  if (pathname.startsWith("/documents/")) return "Chi tiết tài liệu";
  if (pathname === "/my-documents") return "Tài liệu của tôi";
  if (pathname === "/rooms") return "Đặt phòng học";
  if (pathname.startsWith("/rooms/")) return "Chi tiết và đặt phòng";
  if (pathname === "/bookings") return "Lịch đặt của tôi";
  return "SmartUniLib";
}

export function UserLayoutShell({
  children,
  user,
  upcomingBookingsCount,
  approvedDocsCount,
  quickDocs,
  quickRooms,
}: UserLayoutShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useClerk();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifRead, setNotifRead] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const notifWrapRef = useRef<HTMLDivElement | null>(null);

  const pageTitle = getPageTitle(pathname);
  const initials = getInitials(user.fullName || user.email);

  const isBanned = user.isBanned;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMobileSearchOpen(true);
        setSearchFocused(true);
        setNotifOpen(false);
        setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if (e.key === "Escape") {
        setSearchFocused(false);
        setNotifOpen(false);
        setMobileSearchOpen(false);
        setMobileOpen(false);
      }
    }

    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(target)
      ) {
        setSearchFocused(false);
      }
      if (notifWrapRef.current && !notifWrapRef.current.contains(target)) {
        setNotifOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const searchResults = useMemo(() => {
    const cleaned = normalizeVietnamese(searchQuery);
    if (!cleaned) return { docs: [] as QuickDoc[], rooms: [] as QuickRoom[] };

    const terms = cleaned.split(/\s+/).filter(Boolean);
    const matchedDocs = quickDocs
      .filter((d) => {
        const hay = normalizeVietnamese(
          `${d.title} ${d.subjectName} ${d.subjectCode}`,
        );
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 4);

    const matchedRooms = quickRooms
      .filter((r) => {
        const hay = normalizeVietnamese(`Phòng ${r.name} ${r.capacity}`);
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 3);

    return { docs: matchedDocs, rooms: matchedRooms };
  }, [quickDocs, quickRooms, searchQuery]);

  const showSearchPopover = searchFocused && searchQuery.trim().length > 0;

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchFocused(false);
    setMobileSearchOpen(false);
    router.push(q ? `/documents?q=${encodeURIComponent(q)}` : "/documents");
  }

  return (
    <div className="sul-v2">
      <div className="shell">
        <UserSidebar
          user={user}
          upcomingBookingsCount={upcomingBookingsCount}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
        />

        <div
          className={`backdrop ${mobileOpen ? "open" : ""}`}
          onClick={() => setMobileOpen(false)}
          aria-hidden={!mobileOpen}
        />

        <div className="workspace">
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="icon-btn mobile-menu"
                aria-label="Mở menu điều hướng"
                aria-expanded={mobileOpen}
                aria-controls="student-sidebar"
                onClick={() => setMobileOpen((prev) => !prev)}
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="breadcrumb">
                <strong>{pageTitle}</strong>
              </div>
            </div>

            <div className="topbar-actions">
              <div
                ref={searchWrapRef}
                className={`search-wrap ${mobileSearchOpen ? "open" : ""}`}
              >
                <Search className="h-[17px] w-[17px] shrink-0" />
                <form onSubmit={handleSearchSubmit} className="min-w-0 flex-1">
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => {
                      setSearchFocused(true);
                      setNotifOpen(false);
                    }}
                    placeholder="Tìm tài liệu, phòng học..."
                    autoComplete="off"
                    aria-label="Tìm kiếm nhanh tài liệu và phòng học"
                  />
                </form>
                <kbd>Ctrl K</kbd>

                {showSearchPopover && (
                  <div className="popover search-results">
                    <h3>Kết quả tìm kiếm</h3>
                    {searchResults.docs.map((doc) => (
                      <Link
                        key={doc.id}
                        href={`/documents/${doc.id}`}
                        className="popover-item"
                        onClick={() => {
                          setSearchFocused(false);
                          setMobileSearchOpen(false);
                          setSearchQuery("");
                        }}
                      >
                        <span className="icon-tile">
                          <FileText className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0">
                          <strong className="block truncate">{doc.title}</strong>
                          <small className="truncate">
                            {doc.subjectCode} · {doc.subjectName}
                          </small>
                        </span>
                      </Link>
                    ))}

                    {searchResults.rooms.map((room) => (
                      <Link
                        key={room.id}
                        href={`/rooms/${room.id}`}
                        className="popover-item"
                        onClick={() => {
                          setSearchFocused(false);
                          setMobileSearchOpen(false);
                          setSearchQuery("");
                        }}
                      >
                        <span className="icon-tile">
                          <DoorOpen className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0">
                          <strong className="block truncate">
                            Phòng {room.name}
                          </strong>
                          <small>
                            {getRoomTypeLabel(room.capacity)} · {room.capacity} người
                          </small>
                        </span>
                      </Link>
                    ))}

                    {searchResults.docs.length === 0 &&
                      searchResults.rooms.length === 0 && (
                        <div className="empty-state py-5 text-sm">
                          Không tìm thấy kết quả phù hợp. Nhấn Enter để tìm trong
                          toàn bộ thư viện.
                        </div>
                      )}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="icon-btn mobile-search"
                aria-label="Tìm kiếm"
                onClick={() => {
                  setMobileSearchOpen((prev) => {
                    const next = !prev;
                    if (next) {
                      setTimeout(() => searchInputRef.current?.focus(), 0);
                    }
                    return next;
                  });
                }}
              >
                <Search className="h-5 w-5" />
              </button>

              <div ref={notifWrapRef} className="notification-wrap">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Thông báo"
                  aria-expanded={notifOpen}
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    setNotifRead(true);
                    setSearchFocused(false);
                  }}
                >
                  <Bell className="h-5 w-5" />
                  {!notifRead && (upcomingBookingsCount > 0 || isBanned) && (
                    <i className="notification-dot" />
                  )}
                </button>

                {notifOpen && (
                  <div className="popover">
                    <h3>Thông báo</h3>
                    {isBanned && user.bannedUntil && (
                      <Link
                        href="/bookings"
                        className="popover-item"
                        onClick={() => setNotifOpen(false)}
                      >
                        <span className="icon-tile ad-red">
                          <ShieldAlert className="h-[18px] w-[18px]" />
                        </span>
                        <span>
                          <strong>Quyền đặt phòng đang tạm khóa</strong>
                          <small>
                            Hết hạn lúc {formatVietnamDateTime(user.bannedUntil)}
                          </small>
                        </span>
                      </Link>
                    )}

                    <Link
                      href="/bookings"
                      className="popover-item"
                      onClick={() => setNotifOpen(false)}
                    >
                      <span className="icon-tile">
                        <CalendarCheck className="h-[18px] w-[18px]" />
                      </span>
                      <span>
                        <strong>Lịch đặt phòng học</strong>
                        <small>
                          {upcomingBookingsCount > 0
                            ? `Bạn có ${upcomingBookingsCount} lượt đặt sắp tới. Nhớ check-in trong 15 phút đầu.`
                            : "Kiểm tra lịch đặt hoặc chọn phòng học mới."}
                        </small>
                      </span>
                    </Link>

                    <Link
                      href="/documents"
                      className="popover-item"
                      onClick={() => setNotifOpen(false)}
                    >
                      <span className="icon-tile">
                        <Library className="h-[18px] w-[18px]" />
                      </span>
                      <span>
                        <strong>Kho tài liệu số đã kiểm duyệt</strong>
                        <small>
                          Hiện có {approvedDocsCount} tài liệu PDF sẵn sàng tra cứu.
                        </small>
                      </span>
                    </Link>
                  </div>
                )}
              </div>

              <span className="topbar-divider" />

              <button
                type="button"
                className="avatar mini-avatar"
                aria-label={`Tài khoản ${user.fullName}`}
                onClick={() => setProfileOpen(true)}
              >
                {initials}
              </button>
            </div>
          </header>

          <main className="main" tabIndex={-1}>
            {children}
          </main>

          <footer className="footer">
            <span>© 2026 SmartUniLib</span>
            <span>Hệ thống thư viện số &amp; đặt phòng học thông minh</span>
          </footer>
        </div>
      </div>

      {/* Modal Trợ giúp */}
      <ModalDialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Hướng dẫn sử dụng"
        subtitle="SmartUniLib · Cổng sinh viên"
        footer={
          <button
            type="button"
            className="btn secondary"
            onClick={() => setHelpOpen(false)}
          >
            Đóng
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <h3>Thư viện số &amp; Bản quyền</h3>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              Tra cứu giáo trình, bài giảng và đề cương PDF đã được kiểm duyệt.
              Bạn có thể đóng góp tài liệu kèm khai báo bản quyền hợp lệ và theo
              dõi tiến trình duyệt tại mục Tài liệu của tôi.
            </p>
          </div>
          <div>
            <h3>Đặt phòng học trực tuyến</h3>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              Mỗi lượt đặt kéo dài từ 15 đến 120 phút theo bước 15 phút, đặt
              trước tối đa 2 ngày, giới hạn 2 lượt/ngày và tối đa 2 lịch tương
              lai.
            </p>
          </div>
          <div className="info-box">
            <Info className="h-4 w-4 shrink-0" />
            <span>
              Vui lòng đến quầy thủ thư xác nhận nhận phòng trong 15 phút đầu.
              Vắng mặt 3 lần sẽ bị tạm khóa quyền đặt phòng trong 7 ngày.
            </span>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Tài khoản */}
      <ModalDialog
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Tài khoản sinh viên"
        subtitle="Thông tin xác thực từ hệ thống SmartUniLib"
        footer={
          <>
            <button
              type="button"
              className="btn secondary"
              onClick={() => setProfileOpen(false)}
            >
              Đóng
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() => signOut({ redirectUrl: "/sign-in" })}
            >
              <LogOut className="h-4 w-4" />
              Đăng xuất
            </button>
          </>
        }
      >
        <div className="flex items-center gap-3.5">
          <span className="avatar h-13 w-13 text-base">{initials}</span>
          <div className="min-w-0">
            <h3 className="truncate text-lg">{user.fullName}</h3>
            <p className="truncate text-sm text-[var(--muted)]">{user.email}</p>
          </div>
        </div>

        <ul className="details-list">
          <li>
            <span>Vai trò</span>
            <strong>Sinh viên (STUDENT)</strong>
          </li>
          {user.studentId && (
            <li>
              <span>Mã sinh viên</span>
              <strong>{user.studentId}</strong>
            </li>
          )}
          <li>
            <span>Lượt đặt sắp tới</span>
            <strong>{upcomingBookingsCount}</strong>
          </li>
          <li>
            <span>Số lần vắng mặt (No-show)</span>
            <strong>{user.noShowCount} / 3</strong>
          </li>
          {isBanned && user.bannedUntil && (
            <li>
              <span>Tạm khóa đặt phòng đến</span>
              <strong className="text-[var(--ad-red)]">
                {formatVietnamDateTime(user.bannedUntil)}
              </strong>
            </li>
          )}
        </ul>
      </ModalDialog>
    </div>
  );
}
