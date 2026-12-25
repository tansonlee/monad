import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  if (!(await getUser(request.headers))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

// Everything is private except these. The first group matches whole paths, the second prefixes.
export const config = {
  matcher:
    "/((?!(?:login|api/mcp|api/reminders|api/money-sync|sw\\.js|manifest\\.webmanifest|icon\\.svg|apple-icon\\.png|icon-192\\.png|icon-512\\.png|launch-(?:light|dark)\\.png)$|(?:api/auth|_next/static)/).*)",
};
