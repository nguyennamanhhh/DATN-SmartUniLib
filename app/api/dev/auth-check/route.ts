import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return new Response(null, { status: 404 });
  }

  const trace = process.env.GITHUB_ACTIONS === "true";

  if (trace) console.log("[CI] Route entered");

  const { userId } = await auth();

  if (trace) console.log("[CI] Route check completed");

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