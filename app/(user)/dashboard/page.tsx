import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getVietnamDateKey } from "@/lib/ui-helpers";
import { StudentDashboardClient } from "@/components/v2/student-dashboard-client";

export default async function UserDashboardPage() {
  const user = await requireUser();
  const now = new Date();
  const todayKey = getVietnamDateKey(now);

  const [latestDocuments, upcomingBookingsRaw, rooms] = await Promise.all([
    prisma.document.findMany({
      where: { status: "APPROVED" },
      select: {
        id: true,
        title: true,
        subjectCode: true,
        subjectName: true,
        fileSize: true,
      },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.roomBooking.findMany({
      where: {
        userId: user.id,
        status: "CONFIRMED",
        endTime: { gt: now },
      },
      select: {
        id: true,
        roomId: true,
        startTime: true,
        endTime: true,
        room: {
          select: {
            name: true,
          },
        },
      },
      orderBy: { startTime: "asc" },
    }),
    prisma.room.findMany({
      where: { isAvailable: true },
      select: {
        id: true,
        name: true,
        capacity: true,
      },
      orderBy: { name: "asc" },
      take: 3,
    }),
  ]);

  const upcomingBookings = upcomingBookingsRaw.map((b) => ({
    id: b.id,
    roomId: b.roomId,
    roomName: b.room.name,
    startTime: b.startTime.toISOString(),
    endTime: b.endTime.toISOString(),
    dateKey: getVietnamDateKey(b.startTime),
  }));

  return (
    <StudentDashboardClient
      displayName={user.fullName || user.email || "Sinh viên"}
      todayKey={todayKey}
      latestDocuments={latestDocuments}
      upcomingBookings={upcomingBookings}
      rooms={rooms}
    />
  );
}
