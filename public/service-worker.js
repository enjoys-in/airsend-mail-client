// Push from the API (payload: { title, body, url, tag, always? }). A new-mail push is skipped when a tab is
// focused: the socket already shows the mail there. `always`: the super admin's broadcasts, shown in every case.
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      if (!data.always && windows.some((w) => w.focused)) return;
      return self.registration.showNotification(data.title || "New mail", {
        body: data.body,
        icon: "/favicon.png",
        tag: data.tag,
        data: { url: data.url },
      });
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";
  event.waitUntil(clients.openWindow(targetUrl));
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "show-notification") {
    self.registration.showNotification(event.data.title, {
      body: event.data.body,
      icon: "/favicon.png",
      data: { url: event.data.url },
    });
  }
});

// The browser replaced or dropped the push subscription (it expired, or the server's VAPID key changed and the push
// service refused the old one). An open tab subscribes again with the server's current key (lib/web-push.ts); with no
// tab open, the next visit does it.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const w of windows) w.postMessage({ type: "push-subscription-change" });
    }),
  );
});
