import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return new Response(null, { status: 404 });
  }

  const { userId } = await auth();

  return NextResponse.json(
    {
      authenticated: Boolean(userId),
      status: userId ? "SUCCESS" : "UNAUTHORIZED",
    },
    {
      status: userId ? 200 : 401,
    },
  );
}
