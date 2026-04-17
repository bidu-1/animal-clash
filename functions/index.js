const { onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { initializeApp }     = require('firebase-admin/app');
const { getFirestore }      = require('firebase-admin/firestore');
const { getMessaging }      = require('firebase-admin/messaging');

initializeApp();

/**
 * Fires whenever a match document changes.
 * If a card was just played (currentPlay changed), notify the player
 * whose turn it now is.
 */
exports.notifyOnCardPlayed = onDocumentUpdated('matches/{matchId}', async (event) => {
  const before = event.data.before.data();
  const after  = event.data.after.data();

  // Only care about active games
  if (after.status !== 'playing') return;

  const p1Before = before.currentPlay?.player1 ?? null;
  const p1After  = after.currentPlay?.player1  ?? null;
  const p2Before = before.currentPlay?.player2 ?? null;
  const p2After  = after.currentPlay?.player2  ?? null;

  const p1Played = p1Before === null && p1After  !== null;
  const p2Played = p2Before === null && p2After  !== null;

  if (!p1Played && !p2Played) return; // nothing changed

  // If both cards are present the round is being resolved — don't notify yet
  if (p1After !== null && p2After !== null) return;

  let targetUid;
  let senderName;

  if (p1Played && p2After === null) {
    // player1 just played (as dealer); notify player2 to respond
    targetUid  = after.player2;
    senderName = after.playerInfo?.[after.player1]?.name ?? 'Opponent';
  } else if (p2Played && p1After === null) {
    // player2 just played (as dealer); notify player1 to respond
    targetUid  = after.player1;
    senderName = after.playerInfo?.[after.player2]?.name ?? 'Opponent';
  } else {
    return;
  }

  if (!targetUid) return;

  const db = getFirestore();
  const matchId = event.params.matchId;

  // Find the player's document by uid
  const playersSnap = await db.collection('players')
    .where('uid', '==', targetUid)
    .limit(1)
    .get();

  if (playersSnap.empty) return;

  const playerKey  = playersSnap.docs[0].id;
  const tokensSnap = await db.collection('players')
    .doc(playerKey)
    .collection('tokens')
    .get();

  if (tokensSnap.empty) return;

  const tokens = tokensSnap.docs.map(d => d.data().token).filter(Boolean);
  if (tokens.length === 0) return;

  const messaging = getMessaging();
  const gameUrl   = `https://animal-clash-22bf6.web.app/game/${matchId}`;

  // Send to all devices; allSettled so a stale token doesn't block the rest
  const results = await Promise.allSettled(
    tokens.map(token =>
      messaging.send({
        token,
        notification: {
          title: 'Animal Clash 🐾',
          body:  `${senderName} played a card — your turn!`,
        },
        data: { matchId },
        webpush: {
          fcmOptions: { link: gameUrl },
          notification: {
            icon: '/icons/pwa-192.png',
          },
        },
      })
    )
  );

  const sent   = results.filter(r => r.status === 'fulfilled').length;
  const failed = results.filter(r => r.status === 'rejected').length;
  console.log(`Notifications: ${sent} sent, ${failed} failed for match ${matchId}`);
});
