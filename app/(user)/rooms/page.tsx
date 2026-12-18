import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDaysToKey, getVietnamDateKey } from "@/lib/ui-helpers";
import { RoomsCatalog } from "@/components/v2/rooms-catalog";

export default async function RoomsPage() {
  await requireUser();

  const now = new Date();
  const todayKey = getVietnamDateKey(now);
  const rangeStart = new Date(`${todayKey}T00:00:00+07:00`);
  const rangeEnd = new Date(
    `${addDaysToKey(todayKey, 3)}T00:00:00+07:00`,
  );

  const [rooms, busyBookings] = await Promise.all([
    prisma.room.findMany({
      select: {
        id: true,
        name: true,
        capacity: true,
        isAvailable: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.roomBooking.findMany({
      where: {
        status: "CONFIRMED",
        startTime: { lt: rangeEnd },
        endTime: { gt: rangeStart },
      },
      select: {
        roomId: true,
        startTime: true,
        endTime: true,
      },
    }),
  ]);

  return (
    <RoomsCatalog
      rooms={rooms}
      busySlots={busyBookings.map((b) => ({
        roomId: b.roomId,
        startTime: b.startTime.toISOString(),
        endTime: b.endTime.toISOString(),
      }))}
      todayKey={todayKey}
      serverNowMs={now.getTime()}
    />
  );
}
