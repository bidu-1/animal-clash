import { useState } from 'react';
import Card from './Card.jsx';
import { CARDS } from '../lib/cards.js';
import { useAuth } from '../hooks/useAuth.js';
import { saveProfile, restoreProfile } from '../lib/playerProfile.js';
import './ProfileSetup.css';

export default function ProfileSetup({ onSave }) {
  const { uid } = useAuth();

  // 'new' | 'restore' | 'reveal'
  const [mode, setMode] = useState('new');

  // New profile fields
  const [name, setName] = useState('');
  const [avatarCardId, setAvatarCardId] = useState(null);
  const [saving, setSaving] = useState(false);

  // Restore fields
  const [restoreKey, setRestoreKey] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState('');

  // Key reveal
  const [revealedProfile, setRevealedProfile] = useState(null);

  // ── New profile ──────────────────────────────────────────────────────────

  const canSave = name.trim().length > 0 && avatarCardId !== null && !saving;

  async function handleSave() {
    if (!canSave || !uid) return;
    setSaving(true);
    try {
      const playerKey = await saveProfile(uid, { name: name.trim(), avatarCardId });
      setRevealedProfile({ name: name.trim(), avatarCardId, playerKey });
      setMode('reveal');
    } catch (err) {
      console.error('saveProfile error:', err);
    } finally {
      setSaving(false);
    }
  }

  function handleNewKeyDown(e) {
    if (e.key === 'Enter' && canSave) handleSave();
  }

  // ── Restore profile ──────────────────────────────────────────────────────

  const canRestore = restoreKey.trim().length === 6 && !restoring;

  async function handleRestore() {
    if (!canRestore) return;
    setRestoring(true);
    setRestoreError('');
    try {
      const profile = await restoreProfile(restoreKey);
      onSave(profile);
    } catch (err) {
      setRestoreError(err.message);
    } finally {
      setRestoring(false);
    }
  }

  function handleRestoreKeyDown(e) {
    if (e.key === 'Enter' && canRestore) handleRestore();
  }

  // ── Key reveal screen ────────────────────────────────────────────────────

  if (mode === 'reveal' && revealedProfile) {
    return (
      <div className="profile-setup profile-setup--reveal">
        <h1 className="profile-setup__title">You're all set! 🎉</h1>
        <p className="profile-setup__subtitle">Save your player key — it lets you restore your profile on any device</p>

        <div className="profile-setup__key-reveal">
          <span className="profile-setup__key-label">Your player key</span>
          <span className="profile-setup__key-display">{revealedProfile.playerKey}</span>
          <span className="profile-setup__key-hint">Screenshot this or write it down</span>
        </div>

        <button
          className="profile-setup__btn"
          onClick={() => onSave(revealedProfile)}
        >
          Got it! Let's play →
        </button>
      </div>
    );
  }

  // ── Restore screen ───────────────────────────────────────────────────────

  if (mode === 'restore') {
    return (
      <div className="profile-setup">
        <h1 className="profile-setup__title">Welcome back! 🐾</h1>
        <p className="profile-setup__subtitle">Enter your 6-character player key</p>

        <input
          className="profile-setup__input profile-setup__input--key"
          type="text"
          placeholder="e.g. AB3X7Q"
          maxLength={6}
          value={restoreKey}
          onChange={e => setRestoreKey(e.target.value.toUpperCase())}
          onKeyDown={handleRestoreKeyDown}
          autoFocus
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
        />

        {restoreError && (
          <p className="profile-setup__restore-error">{restoreError}</p>
        )}

        <button
          className="profile-setup__btn"
          onClick={handleRestore}
          disabled={!canRestore}
        >
          {restoring ? 'Restoring…' : 'Restore Profile'}
        </button>

        <button
          className="profile-setup__restore-toggle"
          onClick={() => { setMode('new'); setRestoreError(''); setRestoreKey(''); }}
        >
          ← New player instead
        </button>
      </div>
    );
  }

  // ── New profile screen (default) ─────────────────────────────────────────

  return (
    <div className="profile-setup">
      <h1 className="profile-setup__title">Who are you? 🐾</h1>
      <p className="profile-setup__subtitle">Pick a name and your spirit animal</p>

      <input
        className="profile-setup__input"
        type="text"
        placeholder="Your name…"
        maxLength={16}
        value={name}
        onChange={e => setName(e.target.value)}
        onKeyDown={handleNewKeyDown}
        autoFocus
        autoCapitalize="words"
        autoCorrect="off"
        spellCheck={false}
      />

      <p className="profile-setup__pick-label">Choose your avatar</p>

      <div className="profile-setup__grid">
        {CARDS.map(card => (
          <div
            key={card.id}
            className="profile-setup__avatar-cell"
          >
            <Card
              card={card}
              selected={avatarCardId === card.id}
              onClick={c => setAvatarCardId(c.id)}
            />
          </div>
        ))}
      </div>

      <button
        className="profile-setup__btn"
        onClick={handleSave}
        disabled={!canSave}
      >
        {saving ? 'Saving…' : "Let's play! →"}
      </button>

      <button
        className="profile-setup__restore-toggle"
        onClick={() => setMode('restore')}
      >
        Returning player? Restore profile →
      </button>
    </div>
  );
}
