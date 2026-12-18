import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getVietnamDateKey } from "@/lib/ui-helpers";
import { AdminBookingsClient } from "@/components/v2/admin-bookings-client";

type Props = {
  searchParams: Promise<{
    status?: string;
    date?: string;
    roomId?: string;
  }>;
};

export default async function AdminBookingsPage({ searchParams }: Props) {
  await requireRole(["ADMIN", "LIBRARIAN"]);

  const params = await searchParams;
  const now = new Date();
  const todayKey = getVietnamDateKey(now);

  const [rooms, bookings] = await Promise.all([
    prisma.room.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.roomBooking.findMany({
      include: {
        room: { select: { name: true, capacity: true } },
        user: { select: { fullName: true, email: true, studentId: true } },
      },
      orderBy: { startTime: "desc" },
      take: 300,
    }),
  ]);

  const serialized = bookings.map((b) => ({
    id: b.id,
    roomId: b.roomId,
    roomName: b.room.name,
    roomCapacity: b.room.capacity,
    studentName: b.user.fullName || b.user.email,
    studentEmail: b.user.email,
    studentId: b.user.studentId,
    startTime: b.startTime.toISOString(),
    endTime: b.endTime.toISOString(),
    dateKey: getVietnamDateKey(b.startTime),
    status: b.status,
    checkedInAt: b.checkedInAt ? b.checkedInAt.toISOString() : null,
  }));

  return (
    <AdminBookingsClient
      bookings={serialized}
      rooms={rooms}
      todayKey={todayKey}
      serverNowMs={now.getTime()}
      initialDate={params.date}
      initialRoomId={params.roomId || "ALL"}
      initialStatus={params.status || "ALL"}
    />
  );
}
