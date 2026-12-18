import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UserLayoutShell } from "@/components/user-layout-shell";

export default async function UserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["STUDENT"]);
  const now = new Date();

  const [upcomingBookingsCount, approvedDocsCount, quickDocs, quickRooms] =
    await Promise.all([
      prisma.roomBooking.count({
        where: {
          userId: user.id,
          status: "CONFIRMED",
          endTime: { gt: now },
        },
      }),
      prisma.document.count({
        where: { status: "APPROVED" },
      }),
      prisma.document.findMany({
        where: { status: "APPROVED" },
        select: {
          id: true,
          title: true,
          subjectCode: true,
          subjectName: true,
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.room.findMany({
        where: { isAvailable: true },
        select: {
          id: true,
          name: true,
          capacity: true,
        },
        orderBy: { name: "asc" },
      }),
    ]);

  const userSummary = {
    fullName: user.fullName || user.email || "Sinh viên",
    email: user.email,
    studentId: user.studentId,
    noShowCount: user.noShowCount,
    bannedUntil: user.bannedUntil ? user.bannedUntil.toISOString() : null,
    isBanned:
      user.bannedUntil !== null && user.bannedUntil.getTime() > now.getTime(),
  };

  return (
    <UserLayoutShell
      user={userSummary}
      upcomingBookingsCount={upcomingBookingsCount}
      approvedDocsCount={approvedDocsCount}
      quickDocs={quickDocs}
      quickRooms={quickRooms}
    >
      {children}
    </UserLayoutShell>
  );
}
