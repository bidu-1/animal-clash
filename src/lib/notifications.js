import { getToken } from 'firebase/messaging';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { messaging } from './firebase.js';
import { db } from './firebase.js';

const VAPID_KEY = import.meta.env.VITE_VAPID_KEY;

/**
 * Requests notification permission, obtains the FCM token for this device,
 * and saves it to players/{playerKey}/tokens/{token}.
 *
 * Returns the token string, or null if:
 *   - FCM is not supported in this browser
 *   - The user denied permission
 *   - No VAPID key is configured
 */
export async function requestAndSaveToken(playerKey) {
  if (!messaging)    return null;
  if (!VAPID_KEY)    return null;
  if (!playerKey)    return null;

  // Already denied — don't prompt again
  if (Notification.permission === 'denied') return null;

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return null;

  try {
    const token = await getToken(messaging, { vapidKey: VAPID_KEY });
    if (!token) return null;

    await setDoc(
      doc(db, 'players', playerKey, 'tokens', token),
      { token, updatedAt: serverTimestamp() },
      { merge: true }
    );

    return token;
  } catch (err) {
    // Log but don't crash — notifications are a nice-to-have
    console.warn('FCM token error:', err.message);
    return null;
  }
}
