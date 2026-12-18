import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getVietnamDateKey } from "@/lib/ui-helpers";
import { MyBookingsClient } from "@/components/v2/my-bookings-client";

export default async function MyBookingsPage() {
  const user = await requireUser();
  const now = new Date();
  const todayKey = getVietnamDateKey(now);

  const bookings = await prisma.roomBooking.findMany({
    where: { userId: user.id },
    include: {
      room: {
        select: {
          name: true,
          capacity: true,
          isAvailable: true,
        },
      },
    },
    orderBy: { startTime: "desc" },
  });

  const serialized = bookings.map((b) => ({
    id: b.id,
    roomId: b.roomId,
    roomName: b.room.name,
    roomCapacity: b.room.capacity,
    roomAvailable: b.room.isAvailable,
    startTime: b.startTime.toISOString(),
    endTime: b.endTime.toISOString(),
    status: b.status,
    checkedInAt: b.checkedInAt ? b.checkedInAt.toISOString() : null,
    dateKey: getVietnamDateKey(b.startTime),
  }));

  return (
    <MyBookingsClient
      bookings={serialized}
      todayKey={todayKey}
      serverNowMs={now.getTime()}
      userNoShowCount={user.noShowCount}
      userBannedUntil={user.bannedUntil ? user.bannedUntil.toISOString() : null}
    />
  );
}
