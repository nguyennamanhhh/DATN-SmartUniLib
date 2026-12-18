import { notFound } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDaysToKey, getVietnamDateKey } from "@/lib/ui-helpers";
import { RoomBookingScheduler } from "@/components/v2/room-booking-scheduler";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export default async function RoomDetailPage({ params }: Props) {
  const user = await requireUser();
  const { id } = await params;

  const room = await prisma.room.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      capacity: true,
      isAvailable: true,
    },
  });

  if (!room || !room.isAvailable) {
    notFound();
  }

  const now = new Date();
  const todayKey = getVietnamDateKey(now);
  const rangeStart = new Date(`${todayKey}T00:00:00+07:00`);
  const rangeEnd = new Date(`${addDaysToKey(todayKey, 3)}T00:00:00+07:00`);

  const existingBookings = await prisma.roomBooking.findMany({
    where: {
      roomId: room.id,
      status: "CONFIRMED",
      startTime: { lt: rangeEnd },
      endTime: { gt: rangeStart },
    },
    select: {
      startTime: true,
      endTime: true,
      userId: true,
    },
    orderBy: { startTime: "asc" },
  });

  return (
    <RoomBookingScheduler
      room={room}
      todayKey={todayKey}
      serverNowMs={now.getTime()}
      existingBookings={existingBookings.map((b) => ({
        startTime: b.startTime.toISOString(),
        endTime: b.endTime.toISOString(),
        isOwn: b.userId === user.id,
      }))}
      userBannedUntil={user.bannedUntil ? user.bannedUntil.toISOString() : null}
    />
  );
}
