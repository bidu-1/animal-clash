import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { subscribeToMatch } from '../lib/gameState.js';
import { CARDS } from '../lib/cards.js';
import './Lobby.css';

const PROFILE_KEY = 'animal_clash_profile';
const BASE_URL = 'https://animal-clash-22bf6.web.app';

function avatarEmoji(avatarCardId) {
  return CARDS.find(c => c.id === avatarCardId)?.emoji ?? '🐾';
}

export default function Lobby() {
  const [searchParams] = useSearchParams();
  const matchId = searchParams.get('matchId');
  const navigate = useNavigate();
  const { uid } = useAuth();

  const [match, setMatch] = useState(null);
  const [copied, setCopied] = useState(false);

  const profile = useMemo(() => {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!matchId) return;
    const unsub = subscribeToMatch(matchId, setMatch);
    return unsub;
  }, [matchId]);

  useEffect(() => {
    if (match?.status === 'playing') {
      navigate(`/game/${matchId}`);
    }
  }, [match?.status, matchId, navigate]);

  const shareUrl = `${BASE_URL}/join/${matchId}`;
  const playerName = profile?.name ?? 'Someone';

  async function handleShare() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Animal Clash 🐾',
          text: `${playerName} challenges you to Animal Clash! Tap to join:`,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // User dismissed share sheet — ignore
    }
  }

  return (
    <div className="lobby-page">

      {/* Player identity confirmation */}
      {profile && (
        <div className="lobby-profile">
          <span className="lobby-profile__avatar">
            {avatarEmoji(profile.avatarCardId)}
          </span>
          <span className="lobby-profile__name">{profile.name}</span>
        </div>
      )}

      <div className="lobby-pulse">🦁</div>

      <h2 className="lobby-heading">Waiting for opponent…</h2>

      {/* Share section */}
      <div className="lobby-share">
        <span className="lobby-share__label">Invite link</span>
        <span className="lobby-share__url">{shareUrl}</span>
        <button className="lobby-share__btn" onClick={handleShare}>
          {copied ? '✅ Copied!' : '📤 Share Invite'}
        </button>
      </div>

      {/* Match ID fallback */}
      <div className="lobby-card">
        <span className="lobby-card__label">Or share match ID</span>
        <span className="lobby-card__id">{matchId ?? '—'}</span>
        <span className="lobby-card__hint">Your opponent can enter this on the home screen</span>
      </div>

      <p className="lobby-hint">
        The game starts automatically<br />as soon as they join.
      </p>
    </div>
  );
}
