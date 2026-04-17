import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getMessaging, isSupported } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: "AIzaSyCqrtiWoR5DwAQuIpK90Em89i4SbvoG5aY",
  authDomain: "animal-clash-22bf6.firebaseapp.com",
  projectId: "animal-clash-22bf6",
  storageBucket: "animal-clash-22bf6.firebasestorage.app",
  messagingSenderId: "112072342924",
  appId: "1:112072342924:web:a1a305383a00af66f82aa9",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db   = getFirestore(app);

// Messaging is only supported in browsers that implement the Push API
// (not in Safari < 16.4, iOS PWA prior to iOS 16.4, or service-worker-less envs).
export const messaging = (await isSupported()) ? getMessaging(app) : null;
