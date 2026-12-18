import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  Files,
  Flag,
  Info,
  ShieldCheck,
} from "lucide-react";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/status-badge";
import {
  addDaysToKey,
  formatVietnamFullDate,
  formatVietnamShortDate,
  formatVietnamTime,
  getInitials,
  getVietnamDateKey,
} from "@/lib/ui-helpers";

const NO_SHOW_GRACE_MS = 15 * 60 * 1000;

export default async function AdminDashboardPage() {
  await requireRole(["ADMIN", "LIBRARIAN"]);

  const now = new Date();
  const todayKey = getVietnamDateKey(now);
  const weekStartKey = addDaysToKey(todayKey, -6);
  const weekRangeStart = new Date(`${weekStartKey}T00:00:00+07:00`);
  const todayRangeStart = new Date(`${todayKey}T00:00:00+07:00`);
  const todayRangeEnd = new Date(`${addDaysToKey(todayKey, 1)}T00:00:00+07:00`);
  const overdueCutoff = new Date(now.getTime() - NO_SHOW_GRACE_MS);

  const [
    totalDocuments,
    approvedDocuments,
    pendingDocumentsCount,
    pendingComplaintsCount,
    overdueCount,
    weekBookings,
    todayBookings,
    recentPendingDocs,
  ] = await Promise.all([
    prisma.document.count(),
    prisma.document.count({ where: { status: "APPROVED" } }),
    prisma.document.count({ where: { status: "PENDING" } }),
    prisma.documentComplaint.count({ where: { status: "PENDING" } }),
    prisma.roomBooking.count({
      where: {
        status: "CONFIRMED",
        checkedInAt: null,
        startTime: { lt: overdueCutoff },
      },
    }),
    prisma.roomBooking.findMany({
      where: {
        startTime: {
          gte: weekRangeStart,
          lt: todayRangeEnd,
        },
      },
      select: {
        id: true,
        startTime: true,
        status: true,
        checkedInAt: true,
      },
    }),
    prisma.roomBooking.findMany({
      where: {
        startTime: { lt: todayRangeEnd },
        endTime: { gt: todayRangeStart },
      },
      include: {
        room: { select: { name: true, capacity: true } },
        user: { select: { fullName: true, email: true, studentId: true } },
      },
      orderBy: { startTime: "asc" },
    }),
    prisma.document.findMany({
      where: { status: "PENDING" },
      include: {
        uploader: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
  ]);

  const activeTodayCount = todayBookings.filter(
    (b) => b.status === "CONFIRMED" && b.endTime > now,
  ).length;

  // Build 7-day stacked bar chart data
  const weekDays = Array.from({ length: 7 }, (_, i) =>
    addDaysToKey(todayKey, i - 6),
  );
  const dailyBuckets = weekDays.map((dayKey) => {
    const items = weekBookings.filter(
      (b) => getVietnamDateKey(b.startTime) === dayKey,
    );
    const checkedIn = items.filter(
      (b) => b.status === "CONFIRMED" && b.checkedInAt !== null,
    ).length;
    const confirmedOnly = items.filter(
      (b) => b.status === "CONFIRMED" && b.checkedInAt === null,
    ).length;
    const other = items.length - checkedIn - confirmedOnly;
    return {
      dayKey,
      label: `${dayKey.slice(8)}/${dayKey.slice(5, 7)}`,
      total: items.length,
      checkedIn,
      confirmedOnly,
      other,
    };
  });

  const maxDaily = Math.max(
    4,
    Math.ceil(Math.max(...dailyBuckets.map((d) => d.total), 0) / 4) * 4,
  );
  const totalQueueCount =
    pendingDocumentsCount + pendingComplaintsCount + overdueCount;

  return (
    <>
      {/* Admin Hero Banner with CSS 3D Analytics Sheet & Shield */}
      <section className="ad-hero">
        <div className="min-w-0">
          <div className="ad-hero-date">
            <CalendarDays className="h-4 w-4" />
            <span>{formatVietnamFullDate(todayKey)}</span>
          </div>
          <h1>Tổng quan quản trị</h1>
          <p>
            Theo dõi hoạt động thư viện số, đặt phòng học và các công việc cần
            xử lý ngay.
          </p>
          <div className="ad-hero-actions">
            <Link
              href="/admin/documents?status=PENDING"
              className="ad-btn primary"
            >
              <Files className="h-4 w-4" />
              Xem tài liệu chờ duyệt
            </Link>
            <Link href="/admin/bookings" className="ad-btn secondary">
              <CalendarDays className="h-4 w-4" />
              Lịch đặt hôm nay
            </Link>
          </div>
        </div>

        <div className="ad-hero-art" aria-hidden="true">
          <div className="ad-art-sheet">
            <i />
            <b />
            <b />
            <b />
            <div>
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="ad-art-shield">
            <ShieldCheck className="h-12 w-12" />
          </div>
          <div className="ad-art-float">
            <CheckCircle2 className="h-6 w-6" />
          </div>
        </div>
      </section>

      {/* 4 KPI Cards */}
      <div className="ad-stat-grid">
        <Link href="/admin/documents" className="ad-stat panel">
          <span className="ad-stat-icon ad-blue">
            <Files className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Tổng tài liệu</span>
            <strong>{totalDocuments}</strong>
            <small>{approvedDocuments} đã duyệt</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link href="/admin/documents?status=PENDING" className="ad-stat panel">
          <span className="ad-stat-icon ad-amber">
            <Clock3 className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Chờ xét duyệt</span>
            <strong>{pendingDocumentsCount}</strong>
            <small>Tài liệu cần kiểm tra</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link href="/admin/bookings" className="ad-stat panel">
          <span className="ad-stat-icon ad-teal">
            <CalendarDays className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Lịch đặt hôm nay</span>
            <strong>{todayBookings.length}</strong>
            <small>{activeTodayCount} đang hoặc sắp học</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link href="/admin/complaints?status=PENDING" className="ad-stat panel">
          <span className="ad-stat-icon ad-purple">
            <Flag className="h-5 w-5" />
          </span>
          <div className="ad-stat-copy">
            <span>Khiếu nại chưa xử lý</span>
            <strong>{pendingComplaintsCount}</strong>
            <small>Cần xác minh bản quyền</small>
          </div>
          <span className="ad-stat-more">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </div>

      {/* 7-Day Activity Chart + Pending Work Queue */}
      <div className="ad-dash-grid">
        <section className="panel ad-chart">
          <div className="ad-section-head">
            <div>
              <h2>Hoạt động đặt phòng</h2>
              <p>7 ngày gần nhất</p>
            </div>
            <span className="ad-chart-total">
              {weekBookings.length} <small>lượt đặt</small>
            </span>
          </div>

          <div className="ad-legend">
            <span>
              <i className="ad-leg-blue" /> Đã xác nhận
            </span>
            <span>
              <i className="ad-leg-green" /> Đã nhận phòng
            </span>
            <span>
              <i className="ad-leg-gray" /> Đã hủy / vắng mặt
            </span>
          </div>

          <div className="ad-chart-body">
            <div className="ad-axis" aria-hidden="true">
              <span>{maxDaily}</span>
              <span>{Math.ceil(maxDaily * 0.75)}</span>
              <span>{Math.ceil(maxDaily * 0.5)}</span>
              <span>{Math.ceil(maxDaily * 0.25)}</span>
              <span>0</span>
            </div>

            <div className="ad-bars">
              {dailyBuckets.map((bucket) => (
                <div key={bucket.dayKey} className="ad-bar-col">
                  <div
                    className="ad-bar-track"
                    title={`${formatVietnamShortDate(bucket.dayKey)}: ${bucket.total} lượt đặt`}
                  >
                    <div
                      className="ad-bar-stack"
                      style={{ height: `${(100 * bucket.total) / maxDaily}%` }}
                    >
                      {bucket.other > 0 && (
                        <span
                          style={{ flex: bucket.other }}
                          className="ad-leg-gray"
                        />
                      )}
                      {bucket.checkedIn > 0 && (
                        <span
                          style={{ flex: bucket.checkedIn }}
                          className="ad-leg-green"
                        />
                      )}
                      {bucket.confirmedOnly > 0 && (
                        <span
                          style={{ flex: bucket.confirmedOnly }}
                          className="ad-leg-blue"
                        />
                      )}
                    </div>
                  </div>
                  <small>{bucket.label}</small>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="panel ad-queue">
          <div className="ad-section-head">
            <div>
              <h2>Công việc cần xử lý</h2>
              <p>Hàng đợi hiện tại</p>
            </div>
            <span className="ad-total-pill">{totalQueueCount}</span>
          </div>

          <Link
            href="/admin/documents?status=PENDING"
            className="ad-queue-row"
          >
            <span className="ad-stat-icon ad-amber">
              <Files className="h-[18px] w-[18px]" />
            </span>
            <span>Tài liệu chờ duyệt</span>
            <strong>{pendingDocumentsCount}</strong>
            <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
          </Link>

          <Link
            href="/admin/complaints?status=PENDING"
            className="ad-queue-row"
          >
            <span className="ad-stat-icon ad-purple">
              <Flag className="h-[18px] w-[18px]" />
            </span>
            <span>Khiếu nại chưa xử lý</span>
            <strong>{pendingComplaintsCount}</strong>
            <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
          </Link>

          <Link href="/admin/bookings" className="ad-queue-row">
            <span className="ad-stat-icon ad-red">
              <AlertTriangle className="h-[18px] w-[18px]" />
            </span>
            <span>Lịch cần kiểm tra vắng mặt</span>
            <strong>{overdueCount}</strong>
            <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
          </Link>

          <div className="ad-queue-foot">
            <Info className="h-4 w-4 shrink-0" />
            <span>
              Xác nhận nhận phòng đúng khung giờ; xử lý vắng mặt sau 15 phút quá
              hạn check-in.
            </span>
          </div>
        </section>
      </div>

      {/* Pending Documents Quick Table */}
      <section className="panel ad-list-panel">
        <div className="ad-section-head">
          <div>
            <h2>Tài liệu chờ xét duyệt</h2>
            <p>{pendingDocumentsCount} tài liệu cần được kiểm tra bản quyền</p>
          </div>
          <Link href="/admin/documents?status=PENDING" className="ad-link">
            Xem tất cả
          </Link>
        </div>

        {recentPendingDocs.length === 0 ? (
          <div className="empty-state py-10">
            <CheckCircle2 className="h-9 w-9 text-[var(--ad-green)]" />
            <h3>Không có tài liệu nào đang chờ duyệt</h3>
          </div>
        ) : (
          <div className="ad-table-scroll">
            <table className="ad-table">
              <thead>
                <tr>
                  <th scope="col">Tài liệu</th>
                  <th scope="col">Người đăng</th>
                  <th scope="col">Ngày gửi</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {recentPendingDocs.map((doc, idx) => {
                  const owner = doc.uploader.fullName || doc.uploader.email;
                  return (
                    <tr key={doc.id}>
                      <td>
                        <div className="ad-doc-cell">
                          <span className={`ad-file-icon tone-${idx % 4}`}>
                            <FileText className="h-[18px] w-[18px]" />
                            <small>PDF</small>
                          </span>
                          <span className="min-w-0">
                            <strong className="truncate">{doc.title}</strong>
                            <small>
                              {doc.subjectCode} · {doc.subjectName}
                            </small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="ad-person">
                          <span
                            className={`ad-person-avatar tone-${idx % 4}`}
                          >
                            {getInitials(owner)}
                          </span>
                          <span className="truncate">{owner}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-[var(--muted)]">
                        {formatVietnamShortDate(doc.createdAt)}
                      </td>
                      <td>
                        <StatusBadge status={doc.status} />
                      </td>
                      <td>
                        <Link
                          href={`/admin/documents/${doc.id}`}
                          className="ad-btn primary"
                        >
                          Xét duyệt
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Today's Bookings Quick Table */}
      <section className="panel ad-list-panel">
        <div className="ad-section-head">
          <div>
            <h2>Lịch đặt hôm nay</h2>
            <p className="capitalize">{formatVietnamFullDate(todayKey)}</p>
          </div>
          <Link href="/admin/bookings" className="ad-link">
            Quản lý lịch đặt
          </Link>
        </div>

        {todayBookings.length === 0 ? (
          <div className="empty-state py-10">
            <CalendarDays className="h-9 w-9 text-[var(--accent)]" />
            <h3>Hôm nay chưa có lượt đặt phòng nào</h3>
          </div>
        ) : (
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
                {todayBookings.slice(0, 6).map((b, idx) => {
                  const student = b.user.fullName || b.user.email;
                  const derivedStatus =
                    b.status !== "CONFIRMED"
                      ? b.status
                      : b.checkedInAt
                        ? "CHECKED_IN"
                        : b.endTime < now
                          ? "WAITING"
                          : "CONFIRMED";

                  return (
                    <tr key={b.id}>
                      <td>
                        <div className="ad-person">
                          <span
                            className={`ad-person-avatar tone-${idx % 4}`}
                          >
                            {getInitials(student)}
                          </span>
                          <div className="min-w-0">
                            <span className="block truncate font-medium">
                              {student}
                            </span>
                            <small className="ad-meta mt-0">
                              {b.user.studentId || b.user.email}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>Phòng {b.room.name}</strong>
                        <small className="ad-meta">
                          {b.room.capacity} người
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
                        <StatusBadge status={derivedStatus} />
                      </td>
                      <td>
                        <Link href="/admin/bookings" className="ad-btn secondary">
                          Chi tiết
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
