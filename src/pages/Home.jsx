import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { createMatch, joinMatch } from '../lib/gameState.js';
import { CARDS } from '../lib/cards.js';
import { useNotifications } from '../hooks/useNotifications.js';
import ProfileSetup from '../components/ProfileSetup.jsx';
import './Home.css';

const PROFILE_KEY = 'animal_clash_profile';

function readProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function avatarEmoji(avatarCardId) {
  return CARDS.find(c => c.id === avatarCardId)?.emoji ?? '🐾';
}

export default function Home() {
  const navigate = useNavigate();
  const { uid, loading: authLoading } = useAuth();

  const [profile, setProfile] = useState(readProfile);
  const [showSetup, setShowSetup] = useState(!profile);

  const { toast, dismissToast } = useNotifications(profile?.playerKey ?? null);

  const [joinId, setJoinId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // ── Profile setup gate ────────────────────────────────────────────────────

  if (showSetup) {
    return (
      <ProfileSetup
        onSave={p => {
          setProfile(p);
          setShowSetup(false);
        }}
      />
    );
  }

  // ── Game actions ──────────────────────────────────────────────────────────

  async function handleNewGame() {
    if (!uid || busy) return;
    setBusy(true);
    setError('');
    try {
      const matchId = await createMatch(uid, profile);
      navigate(`/lobby?matchId=${matchId}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleJoin() {
    const id = joinId.trim();
    if (!uid || busy || !id) return;
    setBusy(true);
    setError('');
    try {
      await joinMatch(id, uid, profile);
      navigate(`/game/${id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function handleJoinKeyDown(e) {
    if (e.key === 'Enter') handleJoin();
  }

  const disabled = authLoading || busy;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="home-page">

      {/* In-app notification toast */}
      {toast && (
        <div className="home-toast">
          <span className="home-toast__body">⚔️ {toast.body}</span>
          <button className="home-toast__dismiss" onClick={dismissToast}>✕</button>
        </div>
      )}

      {/* Profile chip */}
      <div className="home-profile">
        <span className="home-profile__avatar">{avatarEmoji(profile.avatarCardId)}</span>
        <div className="home-profile__info">
          <span className="home-profile__name">{profile.name}</span>
          {profile.playerKey && (
            <span className="home-profile__key">Key: {profile.playerKey}</span>
          )}
        </div>
        <button
          className="home-profile__change"
          onClick={() => setShowSetup(true)}
        >
          Change
        </button>
      </div>

      <div className="home-hero">
        <h1 className="home-title">Animal Clash 🐾</h1>
        <p className="home-subtitle">2-player card battle for the wild throne</p>
      </div>

      <div className="home-section">
        <button
          className="home-btn home-btn--primary"
          onClick={handleNewGame}
          disabled={disabled}
        >
          {busy ? 'Creating…' : '⚔️ New Game'}
        </button>
      </div>

      <div className="home-divider">or</div>

      <div className="home-section">
        <input
          className="home-input"
          type="text"
          placeholder="Paste match ID…"
          value={joinId}
          onChange={e => setJoinId(e.target.value)}
          onKeyDown={handleJoinKeyDown}
          disabled={disabled}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button
          className="home-btn home-btn--secondary"
          onClick={handleJoin}
          disabled={disabled || !joinId.trim()}
        >
          {busy ? 'Joining…' : 'Join Game'}
        </button>
      </div>

      <p className="home-error">{error}</p>
    </div>
  );
}
