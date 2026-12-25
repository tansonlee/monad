"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useEffectEvent } from "react";
import { sendDrafts } from "@/app/journal/draft";
import { today } from "@/lib/dates";
import { sections } from "@/lib/sections";
import { catchUp, useStore } from "./store";

export function Nav({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data, signedOut } = useStore();
  const signedIn = pathname !== "/login";
  const at = sections.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`));

  const update = useEffectEvent(() => {
    if (!signedIn) return;
    void catchUp(at?.part);
    void sendDrafts();
  });
  useEffect(() => update(), [pathname]);

  useEffect(() => {
    if (signedOut) router.replace("/login");
  }, [signedOut, router]);

  // Coming back to the app, or online, picks up a new day and changes made elsewhere.
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && update();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", update);
    void navigator.storage?.persist?.(); // Asks the device not to clear the copy when it's low on space.
    void navigator.serviceWorker?.register(process.env.NODE_ENV === "development" ? "/sw.js?dev" : "/sw.js", { updateViaCache: "none" });
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", update);
    };
  }, []);

  // The number on the app's icon. On iPhone it needs notifications to be allowed.
  const due = data.todos?.filter(({ done, dueDate }) => !done && dueDate && dueDate <= today()).length;
  useEffect(() => {
    if (due !== undefined) void navigator.setAppBadge?.(due).catch(() => {});
  }, [due]);

  if (!signedIn) return null;
  return (
    <>
      <nav>
        {sections.map(({ href, label, icon }) => (
          <Link key={href} href={href} aria-current={href === at?.href ? "page" : undefined}>
            <span aria-hidden>{icon}</span>
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
