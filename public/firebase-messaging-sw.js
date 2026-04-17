// Firebase Cloud Messaging service worker
// Uses the compat SDK so it works in a non-module service worker context.
importScripts('https://www.gstatic.com/firebasejs/10.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.0.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey:            'AIzaSyCqrtiWoR5DwAQuIpK90Em89i4SbvoG5aY',
  authDomain:        'animal-clash-22bf6.firebaseapp.com',
  projectId:         'animal-clash-22bf6',
  storageBucket:     'animal-clash-22bf6.firebasestorage.app',
  messagingSenderId: '112072342924',
  appId:             '1:112072342924:web:a1a305383a00af66f82aa9',
});

const messaging = firebase.messaging();

// Handle background messages (app is closed or in background)
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title ?? 'Animal Clash 🐾';
  const body  = payload.notification?.body  ?? "It's your turn!";
  const matchId = payload.data?.matchId;

  self.registration.showNotification(title, {
    body,
    icon:  '/icons/pwa-192.png',
    badge: '/icons/pwa-192.png',
    data:  { url: matchId ? `/game/${matchId}` : '/' },
  });
});

// Open (or focus) the game tab when the notification is tapped
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url ?? '/';
  const fullUrl   = 'https://animal-clash-22bf6.web.app' + targetUrl;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      const existing = windowClients.find(c => c.url.includes('animal-clash-22bf6.web.app'));
      if (existing) {
        existing.focus();
        return existing.navigate(fullUrl);
      }
      return clients.openWindow(fullUrl);
    })
  );
});
