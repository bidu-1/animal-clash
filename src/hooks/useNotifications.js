import { useEffect, useState } from 'react';
import { onMessage } from 'firebase/messaging';
import { messaging } from '../lib/firebase.js';
import { requestAndSaveToken } from '../lib/notifications.js';

/**
 * Side-effect hook for push notifications.
 *
 * 1. Requests permission and saves the FCM token once after the profile loads.
 * 2. Shows an in-app toast banner when a notification arrives while the app
 *    is in the foreground.
 *
 * Usage: call once in Home (or any top-level component that has the profile).
 */
export function useNotifications(playerKey) {
  const [toast, setToast] = useState(null); // { title, body }

  // ── Register token once ────────────────────────────────────────────────────
  useEffect(() => {
    if (!playerKey) return;
    requestAndSaveToken(playerKey).catch(() => {/* silent */});
  }, [playerKey]);

  // ── In-app foreground message handler ─────────────────────────────────────
  useEffect(() => {
    if (!messaging) return;

    const unsub = onMessage(messaging, (payload) => {
      const title = payload.notification?.title ?? 'Animal Clash 🐾';
      const body  = payload.notification?.body  ?? "It's your turn!";
      setToast({ title, body });
    });

    return unsub;
  }, []);

  function dismissToast() { setToast(null); }

  return { toast, dismissToast };
}
