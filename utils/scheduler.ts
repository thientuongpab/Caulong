
import { Group, Match, Player } from '../types';

/**
 * Generates Round Robin matches for a single group using the Circle Method.
 */
export function generateGroupMatches(group: Group): Match[] {
  const players = [...group.players];
  const matches: Match[] = [];
  
  if (players.length < 2) return [];

  // If odd, add a dummy BYE player
  const hasBye = players.length % 2 !== 0;
  if (hasBye) {
    players.push({ id: 'bye', name: 'BYE' });
  }

  const numPlayers = players.length;
  const numRounds = numPlayers - 1;
  const matchesPerRound = numPlayers / 2;

  // Circle Method: Rotate players around a fixed point (players[0])
  for (let round = 0; round < numRounds; round++) {
    for (let i = 0; i < matchesPerRound; i++) {
      const p1 = players[i];
      const p2 = players[numPlayers - 1 - i];

      // Only add match if it's not against a BYE (unless we want to track BYEs)
      matches.push({
        id: 0, // Placeholder, will be reassigned
        groupName: group.id,
        player1: p1.name,
        player2: p2.name,
        isBye: p1.id === 'bye' || p2.id === 'bye',
        round: round + 1
      });
    }

    // Rotate: Keep index 0, move the rest clockwise
    players.splice(1, 0, players.pop()!);
  }

  return matches;
}

/**
 * Interleaves matches across multiple groups to optimize rest time.
 * Logic: Take Round 1 from all groups, then Round 2, etc.
 * Or simply interleave match-by-match.
 */
export function interleaveMatches(allGroupMatches: Record<string, Match[]>): Match[] {
  const interleaved: Match[] = [];
  const groupIds = Object.keys(allGroupMatches);
  
  // Find the maximum number of matches in any group
  const maxMatches = Math.max(...Object.values(allGroupMatches).map(m => m.length));

  for (let i = 0; i < maxMatches; i++) {
    for (const gid of groupIds) {
      const matches = allGroupMatches[gid];
      if (matches[i]) {
        interleaved.push(matches[i]);
      }
    }
  }

  // Filter out BYE matches for the final schedule view and assign sequence numbers
  return interleaved
    .filter(m => !m.isBye)
    .map((m, index) => ({ ...m, id: index + 1 }));
}
