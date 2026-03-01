// Web3 Chat — Service Worker
// Push 通知の受信・表示とクリックハンドリングを担当する

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Web3 Chat", body: event.data.text(), url: "/chats" };
  }

  const title = payload.title ?? "Web3 Chat";
  const options = {
    body: payload.body ?? "新着メッセージ",
    icon: payload.icon ?? "/web3chaticon.png",
    badge: "/web3chaticon.png",
    tag: payload.tag ?? "web3chat-message",
    renotify: true,
    data: { url: payload.url ?? "/chats" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = event.notification.data?.url ?? "/chats";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // すでに開いているタブがあればそこにフォーカス
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && "focus" in client) {
            client.navigate(url);
            return client.focus();
          }
        }
        // なければ新しいタブを開く
        if (clients.openWindow) {
          return clients.openWindow(url);
        }
      }),
  );
});
