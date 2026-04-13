import { useParams } from 'react-router-dom';

export default function Result() {
  const { matchId } = useParams();
  return (
    <div>
      <h1>Result {matchId}</h1>
    </div>
  );
}
