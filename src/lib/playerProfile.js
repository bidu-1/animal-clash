import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase.js';

const PROFILE_KEY = 'animal_clash_profile';
const CHARSET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export async function generatePlayerKey() {
  while (true) {
    let key = '';
    for (let i = 0; i < 6; i++) {
      key += CHARSET[Math.floor(Math.random() * CHARSET.length)];
    }
    const snap = await getDoc(doc(db, 'players', key));
    if (!snap.exists()) return key;
  }
}

export async function saveProfile(uid, { name, avatarCardId }) {
  const playerKey = await generatePlayerKey();
  await setDoc(doc(db, 'players', playerKey), {
    playerKey,
    name,
    avatarCardId,
    uid,
    createdAt: serverTimestamp(),
  });
  const profile = { name, avatarCardId, playerKey };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  return playerKey;
}

export async function restoreProfile(playerKey) {
  const snap = await getDoc(doc(db, 'players', playerKey.toUpperCase().trim()));
  if (!snap.exists()) throw new Error('Key not found — check for typos');
  const data = snap.data();
  const profile = { name: data.name, avatarCardId: data.avatarCardId, playerKey: data.playerKey };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  return profile;
}

export function getLocalProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
