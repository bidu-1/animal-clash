export const CARDS = [
  // Water
  { id: 'water-4', faction: 'water', animal: 'Great White Shark', emoji: '🦈', points: 4, pointIcon: '💧' },
  { id: 'water-3', faction: 'water', animal: 'Orca',              emoji: '🐋', points: 3, pointIcon: '💧' },
  { id: 'water-2', faction: 'water', animal: 'Crocodile',         emoji: '🐊', points: 2, pointIcon: '💧' },
  { id: 'water-1', faction: 'water', animal: 'Seal',              emoji: '🦭', points: 1, pointIcon: '💧' },

  // Jungle
  { id: 'jungle-4', faction: 'jungle', animal: 'Bengal Tiger', emoji: '🐯', points: 4, pointIcon: '🌿' },
  { id: 'jungle-3', faction: 'jungle', animal: 'Gorilla',      emoji: '🦍', points: 3, pointIcon: '🌿' },
  { id: 'jungle-2', faction: 'jungle', animal: 'Anaconda',     emoji: '🐍', points: 2, pointIcon: '🌿' },
  { id: 'jungle-1', faction: 'jungle', animal: 'Parrot',       emoji: '🦜', points: 1, pointIcon: '🌿' },

  // Forest
  { id: 'forest-4', faction: 'forest', animal: 'Grizzly Bear', emoji: '🐻', points: 4, pointIcon: '🍂' },
  { id: 'forest-3', faction: 'forest', animal: 'Wolf',         emoji: '🐺', points: 3, pointIcon: '🍂' },
  { id: 'forest-2', faction: 'forest', animal: 'Fox',          emoji: '🦊', points: 2, pointIcon: '🍂' },
  { id: 'forest-1', faction: 'forest', animal: 'Hedgehog',     emoji: '🦔', points: 1, pointIcon: '🍂' },

  // Savanna
  { id: 'savanna-4', faction: 'savanna', animal: 'African Lion', emoji: '🦁', points: 4, pointIcon: '🌴' },
  { id: 'savanna-3', faction: 'savanna', animal: 'Elephant',     emoji: '🐘', points: 3, pointIcon: '🌴' },
  { id: 'savanna-2', faction: 'savanna', animal: 'Giraffe',      emoji: '🦒', points: 2, pointIcon: '🌴' },
  { id: 'savanna-1', faction: 'savanna', animal: 'Zebra',        emoji: '🦓', points: 1, pointIcon: '🌴' },
];

export const FACTION_COLORS = {
  water:   '#1a6fa8',
  jungle:  '#2d7d3a',
  forest:  '#6b4c2a',
  savanna: '#c47b18',
};

// Key beats value's faction
export const FACTION_BEATS = {
  water:   'savanna',
  savanna: 'forest',
  forest:  'jungle',
  jungle:  'water',
};

/**
 * Resolves a round between two cards.
 * @param {object} card1 - Player 1's card
 * @param {object} card2 - Player 2's card
 * @returns {{ winner: 'player1'|'player2'|'tie', reason: 'faction'|'points'|'tie' }}
 */
// 16 cards split evenly between 2 players → 8 rounds per game
export const TOTAL_ROUNDS = CARDS.length / 2;

export function resolveRound(card1, card2) {
  const card1BeatsCard2 = FACTION_BEATS[card1.faction] === card2.faction;
  const card2BeatsCard1 = FACTION_BEATS[card2.faction] === card1.faction;

  if (card1BeatsCard2) return { winner: 'player1', reason: 'faction' };
  if (card2BeatsCard1) return { winner: 'player2', reason: 'faction' };

  // Neutral matchup — compare points
  if (card1.points > card2.points) return { winner: 'player1', reason: 'points' };
  if (card2.points > card1.points) return { winner: 'player2', reason: 'points' };

  return { winner: 'tie', reason: 'tie' };
}
