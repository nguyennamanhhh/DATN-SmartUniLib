"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import {
  BookOpen,
  CalendarDays,
  Files,
  Flag,
  LayoutDashboard,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";

import { useTheme } from "@/components/v2/theme-provider";
import { getInitials } from "@/lib/ui-helpers";

export type AdminShellUser = {
  fullName: string;
  email: string;
  role: string;
};

type AdminSidebarProps = {
  user: AdminShellUser;
  counts: {
    pendingDocs: number;
    pendingComplaints: number;
    overdueBookings: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
};

export function AdminSidebar({
  user,
  counts,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const { signOut } = useClerk();
  const { dark, mounted, toggleTheme } = useTheme();

  function isActive(href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const initials = getInitials(user.fullName || user.email);
  const roleLabel = user.role === "ADMIN" ? "Quản trị viên" : "Thủ thư";

  const navItems = [
    {
      href: "/admin",
      label: "Tổng quan",
      icon: LayoutDashboard,
      badge: null as number | null,
      warn: false,
    },
    {
      href: "/admin/documents",
      label: "Quản lý tài liệu",
      icon: Files,
      badge: counts.pendingDocs,
      warn: false,
    },
    {
      href: "/admin/bookings",
      label: "Quản lý đặt phòng",
      icon: CalendarDays,
      badge: null as number | null,
      warn: false,
    },
    {
      href: "/admin/complaints",
      label: "Quản lý khiếu nại",
      icon: Flag,
      badge: counts.pendingComplaints,
      warn: true,
    },
  ];

  return (
    <aside
      id="admin-sidebar"
      className={`sidebar ${mobileOpen ? "open" : ""}`}
      aria-label="Thanh điều hướng quản trị"
    >
      <Link
        className="brand"
        href="/admin"
        onClick={onCloseMobile}
        aria-label="Trang quản trị SmartUniLib"
      >
        <span className="brand-mark">
          <BookOpen className="h-6 w-6" />
        </span>
        <span>
          <strong>
            SmartUni<span>Lib</span>
          </strong>
          <small>QUẢN TRỊ THƯ VIỆN</small>
        </span>
      </Link>

      <div className="ad-role">
        <ShieldCheck className="h-[17px] w-[17px] shrink-0" />
        <strong>Không gian quản trị</strong>
      </div>

      <div className="sidebar-body">
        <div className="nav-label">QUẢN LÝ HỆ THỐNG</div>
        <nav aria-label="Điều hướng quản trị">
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
                {item.badge !== null && (
                  <span className={`nav-count ${item.warn ? "warn" : ""}`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="nav-label secondary">HỆ THỐNG</div>
        <nav aria-label="Tùy chọn hệ thống">
          <button type="button" className="nav-link" onClick={toggleTheme}>
            {mounted && dark ? (
              <Sun className="h-[19px] w-[19px]" />
            ) : (
              <Moon className="h-[19px] w-[19px]" />
            )}
            <span>{mounted && dark ? "Giao diện sáng" : "Giao diện tối"}</span>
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
        <div className="profile cursor-default">
          <span className="avatar">{initials}</span>
          <span className="profile-text">
            <strong>{user.fullName}</strong>
            <small>{roleLabel}</small>
          </span>
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--muted)]" />
        </div>
      </div>
    </aside>
  );
}
