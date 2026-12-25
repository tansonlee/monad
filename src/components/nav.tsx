"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { sections } from "@/lib/sections";

export function Nav({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  // Coming back to the app picks up a new day and changes made elsewhere.
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && navigator.onLine && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  if (pathname === "/login") return null;
  return (
    <>
      <nav>
        {sections.map(({ href, label, icon }) => (
          <Link key={href} href={href} aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}>
            <span aria-hidden>{icon}</span>
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
