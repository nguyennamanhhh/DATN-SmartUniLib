"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import {
  BookOpen,
  CalendarDays,
  ChevronsUpDown,
  CircleHelp,
  DoorOpen,
  Files,
  LayoutDashboard,
  Library,
  LogOut,
  Moon,
  Sun,
  Upload,
} from "lucide-react";

import { useTheme } from "@/components/v2/theme-provider";
import { getInitials } from "@/lib/ui-helpers";

export type StudentShellUser = {
  fullName: string;
  email: string;
  studentId: string | null;
  noShowCount: number;
  bannedUntil: string | null;
  isBanned: boolean;
};

type UserSidebarProps = {
  user: StudentShellUser;
  upcomingBookingsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenHelp: () => void;
  onOpenProfile: () => void;
};

const navItems = [
  { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/documents", label: "Thư viện số", icon: Library },
  { href: "/documents/upload", label: "Đăng tải tài liệu", icon: Upload },
  { href: "/my-documents", label: "Tài liệu của tôi", icon: Files },
  { href: "/rooms", label: "Đặt phòng học", icon: DoorOpen },
  { href: "/bookings", label: "Lịch của tôi", icon: CalendarDays, badge: true },
];

export function UserSidebar({
  user,
  upcomingBookingsCount,
  mobileOpen,
  onCloseMobile,
  onOpenHelp,
  onOpenProfile,
}: UserSidebarProps) {
  const pathname = usePathname();
  const { signOut } = useClerk();
  const { dark, mounted, toggleTheme } = useTheme();

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href === "/documents/upload") return pathname === "/documents/upload";
    if (href === "/documents") {
      return (
        pathname === "/documents" ||
        (pathname.startsWith("/documents/") &&
          !pathname.startsWith("/documents/upload"))
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const initials = getInitials(user.fullName || user.email);

  return (
    <aside
      id="student-sidebar"
      className={`sidebar ${mobileOpen ? "open" : ""}`}
      aria-label="Thanh điều hướng sinh viên"
    >
      <Link
        className="brand"
        href="/dashboard"
        onClick={onCloseMobile}
        aria-label="SmartUniLib"
      >
        <span className="brand-mark">
          <BookOpen className="h-6 w-6" />
        </span>
        <span>
          <strong>
            SmartUni<span>Lib</span>
          </strong>
          <small>THƯ VIỆN ĐẠI HỌC</small>
        </span>
      </Link>

      <div className="sidebar-body">
        <div className="nav-label">KHÔNG GIAN CỦA BẠN</div>
        <nav aria-label="Điều hướng chính">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                aria-current={active ? "page" : undefined}
                className={`nav-link ${active ? "active" : ""}`}
              >
                <Icon className="h-[19px] w-[19px]" />
                <span>{item.label}</span>
                {item.badge && (
                  <span className="nav-count">{upcomingBookingsCount}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="nav-label secondary">TÀI KHOẢN</div>
        <nav aria-label="Tài khoản">
          <button
            type="button"
            className="nav-link"
            onClick={toggleTheme}
          >
            {mounted && dark ? (
              <Sun className="h-[19px] w-[19px]" />
            ) : (
              <Moon className="h-[19px] w-[19px]" />
            )}
            <span>{mounted && dark ? "Giao diện sáng" : "Giao diện tối"}</span>
          </button>

          <button
            type="button"
            className="nav-link"
            onClick={() => {
              onCloseMobile();
              onOpenHelp();
            }}
          >
            <CircleHelp className="h-[19px] w-[19px]" />
            <span>Trợ giúp</span>
          </button>

          <button
            type="button"
            className="nav-link danger-link"
            onClick={() => signOut({ redirectUrl: "/sign-in" })}
          >
            <LogOut className="h-[19px] w-[19px]" />
            <span>Đăng xuất</span>
          </button>
        </nav>
      </div>

      <div className="sidebar-footer">
        <button
          type="button"
          className="profile"
          onClick={() => {
            onCloseMobile();
            onOpenProfile();
          }}
        >
          <span className="avatar">{initials}</span>
          <span className="profile-text">
            <strong>{user.fullName}</strong>
            <small>{user.studentId ? `MSSV · ${user.studentId}` : "Sinh viên"}</small>
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-[var(--muted)]" />
        </button>
      </div>
    </aside>
  );
}
