import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { subscribeToMatch, playCard } from '../lib/gameState.js';
import { CARDS, TOTAL_ROUNDS, resolveRound } from '../lib/cards.js';
import Card from '../components/Card.jsx';
import './Game.css';

export default function Game() {
  const { matchId } = useParams();
  const navigate = useNavigate();
  const { uid, loading: authLoading } = useAuth();

  const [match, setMatch] = useState(null);
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  // Holds the last resolved round for 2s so both cards stay visible
  const [resolvedRound, setResolvedRound] = useState(null);

  // Tracks roundHistory length so we can detect new resolutions
  const prevHistoryLen = useRef(null);

  // ── Subscribe to match ──────────────────────────────────────────────────────

  useEffect(() => {
    if (!matchId) return;
    const unsub = subscribeToMatch(matchId, setMatch);
    return unsub;
  }, [matchId]);

  // ── Navigate when finished (after result flash clears) ─────────────────────

  useEffect(() => {
    if (match?.status !== 'finished') return;
    // Delay to let the last round result show for its full 2s
    const t = setTimeout(() => navigate(`/result/${matchId}`), 2500);
    return () => clearTimeout(t);
  }, [match?.status, matchId, navigate]);

  // ── Flash the resolved round for 2s whenever roundHistory grows ────────────

  useEffect(() => {
    if (!match) return;
    const len = match.roundHistory?.length ?? 0;

    if (prevHistoryLen.current === null) {
      // First snapshot — initialise without showing any result
      prevHistoryLen.current = len;
      return;
    }

    if (len > prevHistoryLen.current) {
      const lastRound = match.roundHistory[len - 1];
      setResolvedRound(lastRound);
      setSelectedCardId(null);
      prevHistoryLen.current = len;
    }
  }, [match?.roundHistory?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!resolvedRound) return;
    const t = setTimeout(() => setResolvedRound(null), 2000);
    return () => clearTimeout(t);
  }, [resolvedRound]);

  // ── Guard: not ready yet ────────────────────────────────────────────────────

  if (authLoading || !match || !uid) {
    return <div className="game-loading">Loading…</div>;
  }

  // ── Derived state ───────────────────────────────────────────────────────────

  const myRole       = match.player1 === uid ? 'player1' : 'player2';
  const opponentRole = myRole === 'player1' ? 'player2' : 'player1';
  const opponentUid  = match[opponentRole];

  const myHand = (match.hands?.[uid] ?? [])
    .map(id => CARDS.find(c => c.id === id))
    .filter(Boolean);

  const opponentHandCount = (match.hands?.[opponentUid] ?? []).length;

  const myCardId       = match.currentPlay[myRole];
  const opponentCardId = match.currentPlay[opponentRole];

  // isMyTurn per spec:
  // - I'm the dealer and haven't played yet, OR
  // - I'm not the dealer, the dealer has played, and I haven't responded yet
  const isDealer = match.dealer === myRole;
  const isMyTurn = !resolvedRound && (
    (isDealer  && myCardId === null) ||
    (!isDealer && opponentCardId !== null && myCardId === null)
  );

  const myScore       = match.scores[myRole];
  const opponentScore = match.scores[opponentRole];
  const currentPot    = match.pot ?? 0;

  // ── Player display info ─────────────────────────────────────────────────────

  const myInfo       = match.playerInfo?.[uid]         ?? { name: 'You',      avatarCardId: null };
  const opponentInfo = match.playerInfo?.[opponentUid]  ?? { name: 'Opponent', avatarCardId: null };

  const avatarEmoji = (cardId) => CARDS.find(c => c.id === cardId)?.emoji ?? '🙈';
  const truncate    = (str, n = 10) => str.length > n ? str.slice(0, n) + '…' : str;

  // ── Arena display ───────────────────────────────────────────────────────────

  // During the 2s result window, pull cards from roundHistory so they stay
  // visible after currentPlay has been cleared server-side.
  const arenaOpponentCard = resolvedRound
    ? CARDS.find(c => c.id === resolvedRound[`${opponentRole}Card`])
    : opponentCardId ? CARDS.find(c => c.id === opponentCardId) : null;

  const arenaMyCard = resolvedRound
    ? CARDS.find(c => c.id === resolvedRound[`${myRole}Card`])
    : myCardId ? CARDS.find(c => c.id === myCardId) : null;

  // Round to display in the header (keep showing the resolved round's number
  // while the result banner is up so the number doesn't jump)
  const displayRound = resolvedRound ? resolvedRound.round : match.currentRound;

  // ── Result banner ───────────────────────────────────────────────────────────

  let resultOutcome = null;
  let resultLabel   = null;

  if (resolvedRound) {
    if (resolvedRound.winner === myRole)     resultOutcome = 'win';
    else if (resolvedRound.winner === 'tie') resultOutcome = 'tie';
    else                                     resultOutcome = 'lose';

    const reasonLabel = resolvedRound.reason === 'faction' ? ' · faction advantage'
                      : resolvedRound.reason === 'points'  ? ' · higher points'
                      : '';
    const potWon  = resolvedRound.potWon ?? 0;
    const potLabel = potWon > 0 ? ` (+${potWon} from pot)` : '';

    if (resultOutcome === 'win')  resultLabel = `🏆 You win the round! +${resolvedRound.pointsGained} pts${potLabel}${reasonLabel}`;
    if (resultOutcome === 'lose') resultLabel = `Opponent wins${potLabel}${reasonLabel}`;
    if (resultOutcome === 'tie')  resultLabel = '🃏 Draw! Cards go to the pot';
  }

  // ── Status message ──────────────────────────────────────────────────────────

  let statusMsg;
  if (resolvedRound) {
    statusMsg = resultLabel;
  } else if (selectedCardId && isMyTurn) {
    statusMsg = 'Tap Play to confirm';
  } else if (isMyTurn) {
    statusMsg = isDealer ? 'Your turn — play first' : 'Your turn — respond';
  } else if (myCardId !== null) {
    statusMsg = 'Waiting for opponent…';
  } else {
    statusMsg = 'Waiting for opponent to play first…';
  }

  // ── Strong / weak card detection ────────────────────────────────────────────
  // Only meaningful when it's my turn to respond (opponent has already played).
  // We always pass our card as card1 so resolveRound winner 'player1' = "we win".

  function isStrongCard(card) {
    return isMyTurn && arenaOpponentCard !== null
      && resolveRound(card, arenaOpponentCard).winner === 'player1';
  }

  function isWeakCard(card) {
    return isMyTurn && arenaOpponentCard !== null
      && resolveRound(card, arenaOpponentCard).winner === 'player2';
  }

  // ── Play card ───────────────────────────────────────────────────────────────

  async function handlePlay() {
    if (!selectedCardId || submitting) return;
    setSubmitting(true);
    try {
      await playCard(matchId, uid, selectedCardId);
      setSelectedCardId(null);
    } catch (err) {
      console.error('playCard error:', err);
    } finally {
      setSubmitting(false);
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="game-page">

      {/* ── Opponent info bar ── */}
      <div className="opponent-bar">
        <span className="opponent-bar__avatar">{avatarEmoji(opponentInfo.avatarCardId)}</span>
        <span className="opponent-bar__label">{opponentInfo.name}</span>
        <span className="opponent-bar__score">{opponentScore} pts</span>
        <span className="opponent-bar__cards">
          {'🂠 '.repeat(Math.min(opponentHandCount, 8)).trim() || '—'}
        </span>
      </div>

      {/* ── Round indicator ── */}
      <div className="round-bar">
        <span className="round-bar__round">Round {displayRound} / {TOTAL_ROUNDS}</span>
        <span className="round-bar__scores">{myScore} – {opponentScore}</span>
      </div>

      {/* ── Battle arena ── */}
      <div className="arena">
        <div className="arena__slots">
          <div className="arena__slot">
            <span className="arena__slot-label">{truncate(opponentInfo.name)}</span>
            {arenaOpponentCard
              ? <Card card={arenaOpponentCard} />
              : <div className="arena__empty" />
            }
          </div>

          <div className="arena__center">
            <span className="arena__vs">VS</span>
            {currentPot > 0 && (
              <div className="arena__pot">🃏 {currentPot} pts</div>
            )}
          </div>

          <div className="arena__slot">
            <span className="arena__slot-label">{truncate(myInfo.name)}</span>
            {arenaMyCard
              ? <Card card={arenaMyCard} />
              : <div className="arena__empty" />
            }
          </div>
        </div>

        {resolvedRound && (
          <div className={`arena__result arena__result--${resultOutcome}`}>
            {resultLabel}
          </div>
        )}
      </div>

      {/* ── Status / Play button ── */}
      <div className="status-bar">
        {selectedCardId && isMyTurn ? (
          <button
            className="play-btn"
            onClick={handlePlay}
            disabled={submitting}
          >
            {submitting ? 'Playing…' : '⚔️ Play Card'}
          </button>
        ) : (
          <span className={`status-msg${resolvedRound ? ` status-msg--${resultOutcome}` : ''}`}>
            {statusMsg}
          </span>
        )}
      </div>

      {/* ── Your hand ── */}
      <div className="hand-area">
        <div className="hand-header">
          <span className="hand-header__avatar">{avatarEmoji(myInfo.avatarCardId)}</span>
          <span className="hand-header__name">{myInfo.name}</span>
          <span className="hand-header__score">{myScore} pts</span>
        </div>
        <div className="hand-scroll">
          {myHand.map(card => (
            <Card
              key={card.id}
              card={card}
              selected={selectedCardId === card.id}
              disabled={!isMyTurn}
              strong={isStrongCard(card)}
              weak={isWeakCard(card)}
              onClick={() => {
                if (!isMyTurn) return;
                setSelectedCardId(prev => prev === card.id ? null : card.id);
              }}
            />
          ))}
        </div>
      </div>

    </div>
  );
}
