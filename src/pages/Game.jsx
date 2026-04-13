import { useParams } from 'react-router-dom';

export default function Game() {
  const { matchId } = useParams();
  return (
    <div>
      <h1>Game {matchId}</h1>
    </div>
  );
}
