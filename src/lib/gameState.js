import {
  collection,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  onSnapshot,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { CARDS, resolveRound } from './cards.js';

// ─── Helpers ────────────────────────────────────────────────────────────────

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ─── Firestore shape ─────────────────────────────────────────────────────────
//
// matches/{matchId}
// {
//   status:       'waiting' | 'playing' | 'finished'
//   player1:      uid (creator)
//   player2:      uid | null (joiner)
//   hands:        { [uid]: cardId[] }   — 8 cards each, shrinks as cards are played
//   scores:       { player1: number, player2: number }
//   currentRound: number  (1–16)
//   dealer:       'player1' | 'player2'  — who plays first this round
//   currentPlay:  { player1: cardId|null, player2: cardId|null }
//   roundHistory: RoundResult[]
//   winner:       'player1' | 'player2' | 'tie' | null
//   createdAt:    Timestamp
// }
//
// RoundResult { round, player1Card, player2Card, winner, reason, pointsGained }

// ─── Match lifecycle ─────────────────────────────────────────────────────────

/**
 * Creates a new match document. Returns the new matchId.
 */
export async function createMatch(uid) {
  const matchRef = doc(collection(db, 'matches'));
  await setDoc(matchRef, {
    status: 'waiting',
    player1: uid,
    player2: null,
    hands: {},
    scores: { player1: 0, player2: 0 },
    currentRound: 0,
    dealer: 'player1',
    currentPlay: { player1: null, player2: null },
    roundHistory: [],
    winner: null,
    createdAt: serverTimestamp(),
  });
  return matchRef.id;
}

/**
 * Joins an existing match as player2. Deals all 16 cards (8 each) and
 * transitions the match to 'playing'.
 */
export async function joinMatch(matchId, uid) {
  const matchRef = doc(db, 'matches', matchId);
  const snap = await getDoc(matchRef);
  if (!snap.exists()) throw new Error('Match not found');

  const data = snap.data();
  if (data.status !== 'waiting') throw new Error('Match has already started');
  if (data.player1 === uid) throw new Error('You cannot join your own match');

  const cardIds = shuffle(CARDS.map((c) => c.id));
  const hand1 = cardIds.slice(0, 8);
  const hand2 = cardIds.slice(8, 16);

  await updateDoc(matchRef, {
    player2: uid,
    status: 'playing',
    currentRound: 1,
    hands: {
      [data.player1]: hand1,
      [uid]: hand2,
    },
  });
}

// ─── Gameplay ────────────────────────────────────────────────────────────────

/**
 * Plays a card for the given player.
 *
 * Turn order enforced:
 *   - The dealer must play first each round.
 *   - After the dealer plays, the opponent may respond with any card.
 *   - Once both cards are in, the round is resolved automatically.
 */
export async function playCard(matchId, uid, cardId) {
  const matchRef = doc(db, 'matches', matchId);
  const snap = await getDoc(matchRef);
  if (!snap.exists()) throw new Error('Match not found');

  const data = snap.data();
  if (data.status !== 'playing') throw new Error('Match is not in progress');

  const role = data.player1 === uid ? 'player1' : 'player2';
  const otherRole = role === 'player1' ? 'player2' : 'player1';

  if (data.currentPlay[role] !== null) {
    throw new Error('You already played a card this round');
  }

  const isDealer = data.dealer === role;
  const otherHasPlayed = data.currentPlay[otherRole] !== null;

  // Non-dealer must wait for the dealer to play first
  if (!isDealer && !otherHasPlayed) {
    throw new Error('Wait for the dealer to play first');
  }

  // Ensure the card is actually in the player's hand
  if (!data.hands[uid].includes(cardId)) {
    throw new Error('Card not in your hand');
  }

  const updatedHand = data.hands[uid].filter((id) => id !== cardId);

  // ── Both players have now played — resolve the round ──────────────────────
  if (otherHasPlayed) {
    const p1CardId = role === 'player1' ? cardId : data.currentPlay.player1;
    const p2CardId = role === 'player2' ? cardId : data.currentPlay.player2;

    const card1 = CARDS.find((c) => c.id === p1CardId);
    const card2 = CARDS.find((c) => c.id === p2CardId);
    const result = resolveRound(card1, card2);

    const pointsGained = card1.points + card2.points;

    const roundEntry = {
      round: data.currentRound,
      player1Card: p1CardId,
      player2Card: p2CardId,
      winner: result.winner,
      reason: result.reason,
      pointsGained,
    };

    const isLastRound = data.currentRound === 16;
    const nextDealer = data.dealer === 'player1' ? 'player2' : 'player1';

    // Score increments (ties award no points to either player)
    const scoreUpdates = {};
    if (result.winner === 'player1') {
      scoreUpdates['scores.player1'] = increment(pointsGained);
    } else if (result.winner === 'player2') {
      scoreUpdates['scores.player2'] = increment(pointsGained);
    }

    const updates = {
      ...scoreUpdates,
      [`hands.${uid}`]: updatedHand,
      currentPlay: { player1: null, player2: null },
      roundHistory: [...data.roundHistory, roundEntry],
      dealer: nextDealer,
    };

    if (isLastRound) {
      // Compute final scores locally to determine the match winner
      let p1Final = data.scores.player1;
      let p2Final = data.scores.player2;
      if (result.winner === 'player1') p1Final += pointsGained;
      else if (result.winner === 'player2') p2Final += pointsGained;

      updates.status = 'finished';
      updates.winner =
        p1Final > p2Final ? 'player1' : p2Final > p1Final ? 'player2' : 'tie';
      updates.currentRound = 16;
    } else {
      updates.currentRound = data.currentRound + 1;
    }

    await updateDoc(matchRef, updates);

  // ── Only this player has played — wait for the other ─────────────────────
  } else {
    await updateDoc(matchRef, {
      [`currentPlay.${role}`]: cardId,
      [`hands.${uid}`]: updatedHand,
    });
  }
}

// ─── Queries & subscriptions ─────────────────────────────────────────────────

/**
 * Fetches a match once. Throws if not found.
 */
export async function getMatch(matchId) {
  const snap = await getDoc(doc(db, 'matches', matchId));
  if (!snap.exists()) throw new Error('Match not found');
  return { id: snap.id, ...snap.data() };
}

/**
 * Subscribes to real-time match updates.
 * Returns an unsubscribe function — call it when the component unmounts.
 *
 * @param {string} matchId
 * @param {(match: object) => void} callback
 * @returns {() => void} unsubscribe
 */
export function subscribeToMatch(matchId, callback) {
  return onSnapshot(doc(db, 'matches', matchId), (snap) => {
    if (snap.exists()) {
      callback({ id: snap.id, ...snap.data() });
    }
  });
}
