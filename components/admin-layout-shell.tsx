"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Files,
  Flag,
  Menu,
} from "lucide-react";

import { AdminSidebar, type AdminShellUser } from "@/components/admin-sidebar";
import { ModalDialog } from "@/components/v2/modal-dialog";
import { formatVietnamFullDate, getInitials } from "@/lib/ui-helpers";

type AdminLayoutShellProps = {
  children: React.ReactNode;
  user: AdminShellUser;
  todayKey: string;
  counts: {
    pendingDocs: number;
    pendingComplaints: number;
    overdueBookings: number;
  };
};

function getAdminPageTitle(pathname: string): string {
  if (pathname === "/admin") return "Tổng quan quản trị";
  if (pathname === "/admin/documents") return "Quản lý tài liệu";
  if (pathname.startsWith("/admin/documents/")) return "Chi tiết kiểm duyệt";
  if (pathname === "/admin/bookings") return "Quản lý đặt phòng";
  if (pathname === "/admin/complaints") return "Quản lý khiếu nại";
  if (pathname.startsWith("/admin/complaints/")) return "Chi tiết khiếu nại";
  return "Quản trị SmartUniLib";
}

export function AdminLayoutShell({
  children,
  user,
  todayKey,
  counts,
}: AdminLayoutShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const pageTitle = getAdminPageTitle(pathname);
  const initials = getInitials(user.fullName || user.email);
  const hasPendingWork =
    counts.pendingDocs > 0 ||
    counts.pendingComplaints > 0 ||
    counts.overdueBookings > 0;

  return (
    <div className="sul-v2 ad-body">
      <div className="shell">
        <AdminSidebar
          user={user}
          counts={counts}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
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
                aria-label="Mở menu quản trị"
                aria-expanded={mobileOpen}
                aria-controls="admin-sidebar"
                onClick={() => setMobileOpen((prev) => !prev)}
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="breadcrumb">
                <strong>{pageTitle}</strong>
              </div>
            </div>

            <div className="topbar-actions">
              <span className="ad-header-date">
                {formatVietnamFullDate(todayKey)}
              </span>

              <button
                type="button"
                className="icon-btn"
                aria-label="Công việc chờ xử lý"
                onClick={() => setAlertsOpen(true)}
              >
                <Bell className="h-5 w-5" />
                {hasPendingWork && <i className="notification-dot" />}
              </button>

              <span className="topbar-divider" />

              <span
                className="avatar mini-avatar"
                title={`${user.fullName} (${user.role})`}
                aria-label={user.fullName}
              >
                {initials}
              </span>
            </div>
          </header>

          <main className="main" tabIndex={-1}>
            {children}
          </main>

          <footer className="footer">
            <span>© 2026 SmartUniLib</span>
            <span>Cổng quản trị thư viện số &amp; đặt phòng học</span>
          </footer>
        </div>
      </div>

      {/* Pending Work Alerts Modal */}
      <ModalDialog
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        title="Công việc cần xử lý"
        subtitle="Tổng hợp trực tiếp từ cơ sở dữ liệu"
        footer={
          <button
            type="button"
            className="ad-btn secondary"
            onClick={() => setAlertsOpen(false)}
          >
            Đóng
          </button>
        }
      >
        <div className="grid gap-2.5">
          <Link
            href="/admin/documents?status=PENDING"
            className="ad-btn secondary justify-start"
            onClick={() => setAlertsOpen(false)}
          >
            <Files className="h-4 w-4 text-[var(--ad-amber)]" />
            <span>Tài liệu chờ duyệt ({counts.pendingDocs})</span>
          </Link>

          <Link
            href="/admin/complaints?status=PENDING"
            className="ad-btn secondary justify-start"
            onClick={() => setAlertsOpen(false)}
          >
            <Flag className="h-4 w-4 text-[var(--ad-purple)]" />
            <span>Khiếu nại chờ xử lý ({counts.pendingComplaints})</span>
          </Link>

          <Link
            href="/admin/bookings"
            className="ad-btn secondary justify-start"
            onClick={() => setAlertsOpen(false)}
          >
            <AlertTriangle className="h-4 w-4 text-[var(--ad-red)]" />
            <span>Lịch quá hạn cần kiểm tra vắng mặt ({counts.overdueBookings})</span>
          </Link>
        </div>
      </ModalDialog>
    </div>
  );
}
