import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { getMatch } from '../lib/gameState.js';
import { CARDS } from '../lib/cards.js';
import './Result.css';

// ── Helpers ──────────────────────────────────────────────────────────────────

const POINT_ICON = '⭐';
const MAX_ICONS = 8;

function pointIcons(score) {
  if (score <= 0) return '';
  if (score <= MAX_ICONS) return POINT_ICON.repeat(score);
  return POINT_ICON.repeat(MAX_ICONS) + ` +${score - MAX_ICONS} more`;
}

function announcement(outcome, firstName) {
  if (outcome === 'win')  return { emoji: '🏆', text: `${firstName} is the king of the wild! 🏆` };
  if (outcome === 'lose') return { emoji: '😅', text: "The animals got you this time 😅" };
  return { emoji: '🤝', text: "A wild draw! 🤝" };
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function Result() {
  const { matchId } = useParams();
  const navigate    = useNavigate();
  const { uid, loading: authLoading } = useAuth();

  const [match, setMatch] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!matchId || authLoading || !uid) return;
    getMatch(matchId)
      .then(setMatch)
      .catch(err => setError(err.message));
  }, [matchId, authLoading, uid]);

  // ── Loading / error ───────────────────────────────────────────────────────

  if (authLoading || (!match && !error)) {
    return <div className="result-loading">Loading results…</div>;
  }

  if (error) {
    return <div className="result-loading result-loading--error">{error}</div>;
  }

  // ── Derived values ────────────────────────────────────────────────────────

  const myRole       = match.player1 === uid ? 'player1' : 'player2';
  const opponentRole = myRole === 'player1' ? 'player2' : 'player1';
  const opponentUid  = match[opponentRole];

  const myInfo       = match.playerInfo?.[uid]         ?? { name: 'You',      avatarCardId: null };
  const opponentInfo = match.playerInfo?.[opponentUid] ?? { name: 'Opponent', avatarCardId: null };

  const myName       = myInfo.name;
  const opponentName = opponentInfo.name;
  const myFirstName  = myName.split(' ')[0];

  const myScore       = match.scores[myRole];
  const opponentScore = match.scores[opponentRole];

  const outcome =
    match.winner === myRole ? 'win'  :
    match.winner === 'tie'  ? 'tie'  : 'lose';

  // Column highlight class for each score panel
  const myColMod =
    match.winner === myRole       ? 'winner' :
    match.winner === opponentRole ? 'loser'  : 'tie';

  const opponentColMod =
    match.winner === opponentRole ? 'winner' :
    match.winner === myRole       ? 'loser'  : 'tie';

  const { emoji, text } = announcement(outcome, myFirstName);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="result-page">

      {/* ── 1. Winner announcement ── */}
      <div className="result-announcement">
        {/* key forces the animation to replay if outcome somehow changes */}
        <span
          className={`result-announcement__emoji result-announcement__emoji--${outcome}`}
          key={outcome}
        >
          {emoji}
        </span>
        <p className={`result-announcement__text result-announcement__text--${outcome}`}>
          {text}
        </p>
      </div>

      {/* ── 2. Final scores ── */}
      <div className="result-scores">
        <div className={`result-scores__col result-scores__col--${myColMod}`}>
          <span className="result-scores__label">{myName}</span>
          <span className="result-scores__number">{myScore}</span>
          <span className="result-scores__icons">{pointIcons(myScore)}</span>
        </div>
        <div className={`result-scores__col result-scores__col--${opponentColMod}`}>
          <span className="result-scores__label">{opponentName}</span>
          <span className="result-scores__number">{opponentScore}</span>
          <span className="result-scores__icons">{pointIcons(opponentScore)}</span>
        </div>
      </div>

      {/* ── 3. Round breakdown ── */}
      <div className="result-history">
        <p className="result-history__title">Round by round</p>

        {match.roundHistory.map((entry) => {
          const myCard       = CARDS.find(c => c.id === entry[`${myRole}Card`]);
          const opponentCard = CARDS.find(c => c.id === entry[`${opponentRole}Card`]);

          const roundOutcome =
            entry.winner === myRole ? 'win'  :
            entry.winner === 'tie'  ? 'tie'  : 'lose';

          const potWon = entry.potWon ?? 0;
          const outcomeLabel =
            roundOutcome === 'tie'               ? '🃏 → pot'
            : roundOutcome === 'win' && potWon > 0 ? `🏆 +${entry.pointsGained} pts (🃏 +${potWon})`
            : roundOutcome === 'win'              ? `🏆 +${entry.pointsGained} pts`
            :                                       '❌';

          return (
            <div key={entry.round} className="result-history__row">
              <span className="result-history__round">#{entry.round}</span>

              <div className="result-history__cards">
                {/* My card */}
                <div className="result-history__card">
                  <span className="result-history__card-emoji">{myCard?.emoji}</span>
                  <span className="result-history__card-name">{myCard?.animal}</span>
                </div>

                <span className="result-history__vs">vs</span>

                {/* Opponent card */}
                <div className="result-history__card">
                  <span className="result-history__card-emoji">{opponentCard?.emoji}</span>
                  <span className="result-history__card-name">{opponentCard?.animal}</span>
                </div>
              </div>

              <span className={`result-history__outcome result-history__outcome--${roundOutcome}`}>
                {outcomeLabel}
              </span>
            </div>
          );
        })}
      </div>

      {/* ── 4. Action buttons ── */}
      <div className="result-actions">
        <button
          className="result-btn result-btn--primary"
          onClick={() => navigate('/')}
        >
          ⚔️ Play Again
        </button>
        <button
          className="result-btn result-btn--secondary"
          onClick={() => navigate('/')}
        >
          🏠 Home
        </button>
      </div>

    </div>
  );
}
