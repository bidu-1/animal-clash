import {
  collection,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  runTransaction,
  onSnapshot,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { CARDS, TOTAL_ROUNDS, resolveRound } from './cards.js';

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
// RoundResult { round, player1Card, player2Card, winner, reason, pointsGained,
//               potWon?   — pot collected by the winner (win rounds only)
//               potAfter? — pot size after accumulation  (tie rounds only)  }

// ─── Match lifecycle ─────────────────────────────────────────────────────────

/**
 * Creates a new match document. Returns the new matchId.
 * @param {string} uid
 * @param {{ name: string, avatarCardId: string }} playerInfo
 */
export async function createMatch(uid, playerInfo) {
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
    pot: 0,
    playerInfo: {
      [uid]: { name: playerInfo.name, avatarCardId: playerInfo.avatarCardId },
    },
    winner: null,
    createdAt: serverTimestamp(),
  });
  return matchRef.id;
}

/**
 * Joins an existing match as player2. Deals all 16 cards (8 each) and
 * transitions the match to 'playing'.
 * @param {string} matchId
 * @param {string} uid
 * @param {{ name: string, avatarCardId: string }} playerInfo
 */
export async function joinMatch(matchId, uid, playerInfo) {
  const matchRef = doc(db, 'matches', matchId);

  // Use a transaction so the read + write are atomic — prevents two players
  // joining simultaneously and halves the number of SDK round-trips vs a
  // separate getDoc + updateDoc.
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(matchRef);
    if (!snap.exists())              throw new Error('Match not found');

    const data = snap.data();
    if (data.status !== 'waiting')   throw new Error('Match has already started');
    if (data.player1 === uid)        throw new Error('You cannot join your own match');

    const cardIds = shuffle(CARDS.map((c) => c.id));
    const hand1   = cardIds.slice(0, TOTAL_ROUNDS);
    const hand2   = cardIds.slice(TOTAL_ROUNDS);

    tx.update(matchRef, {
      player2:      uid,
      status:       'playing',
      currentRound: 1,
      hands: {
        [data.player1]: hand1,
        [uid]:          hand2,
      },
      [`playerInfo.${uid}`]: {
        name:         playerInfo.name,
        avatarCardId: playerInfo.avatarCardId,
      },
    });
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
    const currentPot   = data.pot ?? 0;
    const isLastRound  = data.currentRound === TOTAL_ROUNDS;
    const nextDealer   = data.dealer === 'player1' ? 'player2' : 'player1';

    // ── Base round entry (pot fields added below) ──────────────────────────
    const roundEntry = {
      round:       data.currentRound,
      player1Card: p1CardId,
      player2Card: p2CardId,
      winner:      result.winner,
      reason:      result.reason,
      pointsGained,
    };

    // ── Pot + score logic ──────────────────────────────────────────────────
    const scoreUpdates = {};
    let   potNext;  // value to write to the `pot` field

    if (result.winner === 'tie') {
      // Tied cards feed the pot; no points awarded yet.
      const newPot = currentPot + pointsGained;
      roundEntry.potAfter = newPot;

      if (isLastRound) {
        // Final round tie — split the pot evenly; remainder is discarded.
        const half = Math.floor(newPot / 2);
        scoreUpdates['scores.player1'] = increment(half);
        scoreUpdates['scores.player2'] = increment(half);
        potNext = 0;
      } else {
        potNext = increment(pointsGained); // atomic add; safe under concurrent reads
      }
    } else {
      // Winner collects this round's points plus everything in the pot.
      const totalWon = pointsGained + currentPot;
      roundEntry.potWon = currentPot;

      if (result.winner === 'player1') {
        scoreUpdates['scores.player1'] = increment(totalWon);
      } else {
        scoreUpdates['scores.player2'] = increment(totalWon);
      }
      potNext = 0;
    }

    const updates = {
      ...scoreUpdates,
      pot: potNext,
      [`hands.${uid}`]: updatedHand,
      currentPlay: { player1: null, player2: null },
      roundHistory: [...data.roundHistory, roundEntry],
      dealer: nextDealer,
    };

    if (isLastRound) {
      // Derive final scores to determine the match winner.
      let p1Final = data.scores.player1;
      let p2Final = data.scores.player2;

      if (result.winner === 'player1') {
        p1Final += pointsGained + currentPot;
      } else if (result.winner === 'player2') {
        p2Final += pointsGained + currentPot;
      } else {
        const half = Math.floor((currentPot + pointsGained) / 2);
        p1Final += half;
        p2Final += half;
      }

      updates.status = 'finished';
      updates.winner =
        p1Final > p2Final ? 'player1' : p2Final > p1Final ? 'player2' : 'tie';
      updates.currentRound = TOTAL_ROUNDS;
      updates.pot = 0; // tidy up on game end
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
