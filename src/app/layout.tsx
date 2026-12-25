import type { Metadata, Viewport } from "next";
import { Nav } from "@/components/nav";
import { Reminders } from "@/components/reminders";
import { SignOut } from "@/components/sign-out";
import "./globals.css";

export const metadata: Metadata = {
  title: "Monad",
  description: "One app for everything",
  appleWebApp: { capable: true, title: "Monad" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  // The sky, so it carries on behind the status bar.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#bfe3fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1b33" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <Nav>
          <footer id="settings" popover="auto">
            <Reminders publicKey={process.env.VAPID_PUBLIC_KEY} />
            <SignOut />
          </footer>
        </Nav>
        <main>{children}</main>
        <div className="edge" />
      </body>
    </html>
  );
}
