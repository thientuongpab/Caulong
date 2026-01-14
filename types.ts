
export interface Player {
  id: string;
  name: string;
}

export interface Group {
  id: string; // "A", "B", etc.
  players: Player[];
}

export interface Match {
  id: number;
  groupName: string;
  player1: string;
  player2: string;
  isBye: boolean;
  round: number;
  courtNumber?: number;
  score1?: number;
  score2?: number;
}

export enum AppStep {
  CATEGORY_SELECT = 0,
  GROUP_SELECT = 1,
  PLAYER_ENTRY = 2,
  SCHEDULE_VIEW = 3
}
