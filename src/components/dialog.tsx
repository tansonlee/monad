"use client";

import { useEffect, useRef } from "react";
import styles from "./dialog.module.css";

// What's open is in the address, so the back button closes it.
export const open = (href: string) => window.history.pushState({ sheet: true }, "", href);
/** Opens something over the page you're on, such as one transaction. */
export function openOver(what: "item" | "edit" | "add" | "guests" | "remind", id: string) {
  const { pathname, search } = window.location;
  open(`${pathname}?${new URLSearchParams([...new URLSearchParams(search), [what, id]])}`);
}
export function close() {
  if (window.history.state?.sheet) return window.history.back();
  // It was opened from outside, such as a notification.
  const params = new URLSearchParams(window.location.search);
  for (const what of ["item", "edit", "add", "guests", "remind"]) params.delete(what);
  window.history.replaceState(null, "", `${window.location.pathname.replace(/\/sort$/, "")}${params.size ? `?${params}` : ""}`);
}

export const focus = (title: HTMLElement | null) => title?.focus({ preventScroll: true });

/** Comes up over the page. Needs a title with the id "sheet-title". */
export function Dialog({ sorting, children }: { sorting?: boolean; children: React.ReactNode }) {
  return (
    <dialog
      ref={useDialog()}
      className={styles.dialog}
      data-sorting={sorting || undefined}
      aria-labelledby="sheet-title"
      onClose={close}
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      {children}
    </dialog>
  );
}

/** Opens it, keeps it above the keyboard, and gives the focus back afterwards. */
function useDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    focus(dialog.querySelector("h2"));
    const view = window.visualViewport!;
    const fit = () => dialog.style.setProperty("--keyboard", `${Math.max(0, window.innerHeight - view.height - view.offsetTop)}px`);
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
      focus(opener?.isConnected && opener !== document.body ? opener : document.querySelector("main a[aria-current]"));
    };
  }, []);
  return ref;
}

/** The title along the top, with a way out. */
export const Title = ({ children, done = "Done" }: { children: string; done?: string }) => (
  <div className={styles.title}>
    <h2 id="sheet-title" tabIndex={-1}>
      {children}
    </h2>
    <button type="button" onClick={close}>
      {done}
    </button>
  </div>
);
