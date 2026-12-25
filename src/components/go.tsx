import Link from "next/link";
import type { ComponentProps } from "react";

/** Changes the address without asking the server, so it works offline. The page reads the address itself. */
export const go = (href: string) => window.history.pushState(null, "", href);

/** A link to somewhere else on the same page. */
export function Go({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      onNavigate={(event) => {
        event.preventDefault();
        go(href);
      }}
    />
  );
}
