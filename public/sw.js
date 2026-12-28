// Runs in the background, to open the app without a connection and to show notifications.

// Every page. One that isn't here won't open offline.
const pages = ["/", "/money", "/money/worth", "/money/sort", "/journal", "/trips", "/games", "/games/timeline", "/games/roadtrip", "/games/ducks"];
const dev = self.location.search === "?dev"; // While developing, files change without changing name.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(clients.claim().then(() => dev || keepApp())));

/** Keeps every page and the files it needs. They hold no data: the app keeps that itself. */
async function keepApp() {
  const responses = await Promise.all(pages.map((page) => fetch(page)));
  if (responses.some((response) => !response.ok || response.redirected)) return; // Signed out.
  const texts = await Promise.all(responses.map((response) => response.clone().text()));
  const files = [...new Set(texts.join().match(/\/_next\/static\/[\w./~-]+\.(js|css)/g))];
  const app = await caches.open("app");
  await Promise.all(files.map(async (file) => (await app.match(file)) || app.add(file)));
  await Promise.all(pages.map((page, i) => app.put(page, responses[i])));
  const needed = new Set([...pages, ...files]);
  for (const { url } of await app.keys()) if (!needed.has(new URL(url).pathname)) await app.delete(url);
}

const after = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The latest page, or the kept one if there's no connection or it's too slow. */
async function openPage(event, path) {
  const kept = await caches.match(path, { cacheName: "app" });
  const latest = fetch(event.request);
  event.waitUntil(
    latest.then(async (response) => {
      if (response.ok && (await response.clone().text()) !== (await kept?.clone().text())) await keepApp(); // A new version.
    }).catch(() => {}),
  );
  if (!kept) return latest;
  return (await Promise.race([latest.catch(() => null), after(2500)])) ?? kept.clone();
}

self.addEventListener("fetch", (event) => {
  const { origin, pathname } = new URL(event.request.url);
  if (dev || origin !== self.location.origin || event.request.method !== "GET") return;
  if (event.request.mode === "navigate" && pages.includes(pathname)) event.respondWith(openPage(event, pathname));
  else if (pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.match(pathname, { cacheName: "app" }).then((kept) => kept ?? fetch(event.request)));
  }
});

self.addEventListener("push", (event) => {
  const { title, body, tag, url, badge } = event.data.json();
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, { body, tag, icon: "/icon-192.png", data: url }),
      badge === undefined || navigator.setAppBadge?.(badge),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data ?? "/"));
});
