import { useState } from 'react';
import Card from './Card.jsx';
import { CARDS, FACTION_COLORS } from '../lib/cards.js';

const FACTIONS = ['water', 'jungle', 'forest', 'savanna'];

export default function CardDemo() {
  const [selected, setSelected] = useState(null);

  return (
    <div style={styles.page}>
      <h1 style={styles.title}>Animal Clash — Card Demo</h1>

      {FACTIONS.map(faction => {
        const factionCards = CARDS.filter(c => c.faction === faction);
        return (
          <section key={faction} style={styles.section}>
            <h2 style={{ ...styles.factionLabel, color: FACTION_COLORS[faction] }}>
              {faction.charAt(0).toUpperCase() + faction.slice(1)}
            </h2>
            <div style={styles.row}>
              {factionCards.map(card => (
                <Card
                  key={card.id}
                  card={card}
                  selected={selected === card.id}
                  onClick={c => setSelected(selected === c.id ? null : c.id)}
                />
              ))}
            </div>
          </section>
        );
      })}

      <section style={styles.section}>
        <h2 style={styles.factionLabel}>States</h2>
        <div style={styles.row}>
          <div style={styles.stateGroup}>
            <span style={styles.stateLabel}>face-down</span>
            <Card card={CARDS[0]} faceDown />
          </div>
          <div style={styles.stateGroup}>
            <span style={styles.stateLabel}>selected</span>
            <Card card={CARDS[4]} selected />
          </div>
          <div style={styles.stateGroup}>
            <span style={styles.stateLabel}>disabled</span>
            <Card card={CARDS[8]} disabled />
          </div>
          <div style={styles.stateGroup}>
            <span style={styles.stateLabel}>face-down + selected</span>
            <Card card={CARDS[12]} faceDown selected />
          </div>
        </div>
      </section>
    </div>
  );
}

const styles = {
  page: {
    padding: '24px 16px 40px',
    overflowY: 'auto',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: '28px',
  },
  title: {
    fontSize: '1.2rem',
    fontWeight: 700,
    color: '#fff',
    textAlign: 'center',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  factionLabel: {
    fontSize: '0.75rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '1.5px',
  },
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '10px',
  },
  stateGroup: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
  },
  stateLabel: {
    fontSize: '0.6rem',
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase',
    letterSpacing: '1px',
  },
};
