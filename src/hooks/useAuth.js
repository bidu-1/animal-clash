import { useEffect, useState } from 'react';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase.js';

const LS_KEY = 'animal_clash_uid';

/**
 * Signs the user in anonymously on mount.
 * The uid is mirrored to localStorage so it's available synchronously
 * on the next page load (avoids a loading flicker on refresh).
 *
 * Returns { uid, loading }
 */
export function useAuth() {
  const cached = localStorage.getItem(LS_KEY);
  const [uid, setUid] = useState(cached || null);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        localStorage.setItem(LS_KEY, user.uid);
        setUid(user.uid);
        setLoading(false);
      } else {
        try {
          await signInAnonymously(auth);
          // onAuthStateChanged fires again with the signed-in user
        } catch (err) {
          console.error('Anonymous sign-in failed:', err);
          setLoading(false);
        }
      }
    });
    return unsub;
  }, []);

  return { uid, loading };
}
