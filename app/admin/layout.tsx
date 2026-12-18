import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getVietnamDateKey } from "@/lib/ui-helpers";
import { AdminLayoutShell } from "@/components/admin-layout-shell";

const NO_SHOW_GRACE_MS = 15 * 60 * 1000;

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireRole(["ADMIN", "LIBRARIAN"]);
  const now = new Date();
  const todayKey = getVietnamDateKey(now);
  const overdueCutoff = new Date(now.getTime() - NO_SHOW_GRACE_MS);

  const [pendingDocsCount, pendingComplaintsCount, overdueBookingsCount] =
    await Promise.all([
      prisma.document.count({ where: { status: "PENDING" } }),
      prisma.documentComplaint.count({ where: { status: "PENDING" } }),
      prisma.roomBooking.count({
        where: {
          status: "CONFIRMED",
          checkedInAt: null,
          startTime: { lt: overdueCutoff },
        },
      }),
    ]);

  return (
    <AdminLayoutShell
      user={{
        fullName: user.fullName || user.email || "Quản trị viên",
        email: user.email,
        role: user.role,
      }}
      todayKey={todayKey}
      counts={{
        pendingDocs: pendingDocsCount,
        pendingComplaints: pendingComplaintsCount,
        overdueBookings: overdueBookingsCount,
      }}
    >
      {children}
    </AdminLayoutShell>
  );
}
