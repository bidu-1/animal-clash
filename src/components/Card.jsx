import './Card.css';
import { FACTION_COLORS } from '../lib/cards.js';

export default function Card({
  card,
  faceDown  = false,
  selected  = false,
  disabled  = false,
  strong    = false,
  weak      = false,
  onClick,
}) {
  const faction = card?.faction ?? 'water';
  const bg = FACTION_COLORS[faction];

  const handleClick = () => {
    if (!disabled && !faceDown && onClick) onClick(card);
  };

  // strong / weak are only visually active when face-up, not selected, not disabled
  const showStrong = strong && !faceDown && !selected && !disabled;
  const showWeak   = weak   && !faceDown && !selected && !disabled;

  const className = [
    'card',
    faceDown   ? 'card--face-down' : '',
    selected   ? 'card--selected'  : '',
    disabled   ? 'card--disabled'  : '',
    showStrong ? 'card--strong'    : '',
    showWeak   ? 'card--weak'      : '',
  ].filter(Boolean).join(' ');

  return (
    <div
      className={className}
      style={{ background: bg }}
      onClick={handleClick}
      role={onClick && !disabled && !faceDown ? 'button' : undefined}
      aria-label={faceDown ? 'Face-down card' : card?.animal}
    >
      {faceDown ? (
        <div className="card__back">
          <span className="card__back-icon">🂠</span>
        </div>
      ) : (
        <>
          {showStrong && (
            <span className="card__strong-badge">⭐</span>
          )}
          {showWeak && (
            <span className="card__weak-badge">⚠️</span>
          )}
          <span className="card__emoji">{card.emoji}</span>
          <span className="card__name">{card.animal}</span>
          <span className="card__points">
            {card.pointIcon.repeat(card.points)}
          </span>
        </>
      )}
    </div>
  );
}
