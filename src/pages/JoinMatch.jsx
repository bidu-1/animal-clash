import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { joinMatch } from '../lib/gameState.js';

const PROFILE_KEY = 'animal_clash_profile';

function readProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const spinKeyframes = `
  @keyframes ac-spin {
    from { transform: rotate(0deg); }
    to   { transform: rotate(360deg); }
  }
`;

const pageStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  height: '100%',
  padding: '32px 24px',
  gap: '20px',
  textAlign: 'center',
  maxWidth: '420px',
  margin: '0 auto',
};

const textStyle = {
  fontSize: '1rem',
  color: 'rgba(255,255,255,0.6)',
};

const errorStyle = {
  fontSize: '0.9rem',
  color: '#f07070',
  lineHeight: 1.5,
};

const btnStyle = {
  padding: '14px 36px',
  background: '#e8c93a',
  color: '#1a1a2e',
  border: 'none',
  borderRadius: '14px',
  fontSize: '1rem',
  fontWeight: 800,
  fontFamily: 'inherit',
  cursor: 'pointer',
};

export default function JoinMatch() {
  const { matchId } = useParams();
  const navigate    = useNavigate();
  const { uid, loading: authLoading } = useAuth();

  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading || !uid) return;

    const profile = readProfile();

    // No profile — send to Home where ProfileSetup will run first
    if (!profile) {
      navigate('/');
      return;
    }

    joinMatch(matchId, uid, profile)
      .then(() => navigate(`/game/${matchId}`))
      .catch(err => setError(err.message));
  }, [authLoading, uid, matchId, navigate]);

  if (error) {
    return (
      <div style={pageStyle}>
        <span style={{ fontSize: '2.4rem' }}>😬</span>
        <p style={errorStyle}>{error}</p>
        <button style={btnStyle} onClick={() => navigate('/')}>
          🏠 Go Home
        </button>
      </div>
    );
  }

  return (
    <div style={pageStyle}>
      <style>{spinKeyframes}</style>
      <span style={{ fontSize: '2.4rem', display: 'inline-block', animation: 'ac-spin 1s linear infinite' }}>🐾</span>
      <p style={textStyle}>Joining game…</p>
    </div>
  );
}
