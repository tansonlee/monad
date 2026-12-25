"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sections } from "@/lib/sections";

export function Nav() {
  const pathname = usePathname();
  if (pathname === "/login") return null;
  return (
    <nav>
      {sections.map(({ href, label, icon }) => (
        <Link key={href} href={href} aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}>
          <span aria-hidden>{icon}</span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
