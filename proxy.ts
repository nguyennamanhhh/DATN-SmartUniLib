import { clerkMiddleware } from "@clerk/nextjs/server";
import type { NextRequest, NextFetchEvent } from "next/server";

const clerkProxy = clerkMiddleware({
  jwtKey: process.env.CLERK_JWT_KEY || undefined,
});

export default async function proxy(
  request: NextRequest,
  event: NextFetchEvent,
) {
  const trace =
    process.env.GITHUB_ACTIONS === "true" &&
    request.nextUrl.pathname === "/api/dev/auth-check";

  if (trace) {
    console.log("[CI] Proxy entered");
    console.log("[CI] JWT key configured:", Boolean(process.env.CLERK_JWT_KEY));
  }

  const response = await clerkProxy(request, event);

  if (trace) {
    console.log("[CI] Proxy completed");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};