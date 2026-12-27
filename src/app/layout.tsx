import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Lock, LockSetting } from "@/components/lock-screen";
import { Nav } from "@/components/nav";
import { Reminders } from "@/components/reminders";
import { SignOut } from "@/components/sign-out";
import { Visits } from "@/components/visits";
import { appName, isStaging } from "@/lib/staging";
import "./globals.css";

export const metadata: Metadata = {
  title: appName,
  description: "One app for everything",
  appleWebApp: {
    capable: true,
    title: appName,
    // Shown while the app opens. An iPhone only uses one made for its exact screen: this is 402 × 874, as on iPhone 18 Pro.
    startupImage: ["light", "dark"].map((mode) => ({
      url: `/launch-${mode}.png`,
      media: `(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (prefers-color-scheme: ${mode})`,
    })),
  },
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
    <html lang="en" style={isStaging ? ({ "--mo": "#b59be6" } as React.CSSProperties) : undefined}>
      <body>
        <Lock>
          <Nav>
            <footer id="settings" popover="auto">
              <Suspense>
                <Reminders publicKey={process.env.VAPID_PUBLIC_KEY} />
              </Suspense>
              <LockSetting />
              <SignOut />
            </footer>
          </Nav>
          <main>{children}</main>
        </Lock>
        <div className="edge" />
        {!isStaging && <Visits />}
      </body>
    </html>
  );
}
