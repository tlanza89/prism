export type ClevelandTeamId = 'browns' | 'cavaliers' | 'guardians';
export type GameResult = 'W' | 'L' | 'T' | null;
export type HomeAway = 'home' | 'away';

export type SportsGame = {
  id: string;
  startsAt: string;
  opponent: string;
  homeAway: HomeAway;
  teamScore: string | null;
  opponentScore: string | null;
  result: GameResult;
}

export type ClevelandTeamSchedule = {
  id: ClevelandTeamId;
  name: string;
  record: string | null;
  nextGame: SportsGame | null;
  currentGame: SportsGame | null;
  lastGame: SportsGame | null;
}

export type ClevelandSportsData = {
  teams: ClevelandTeamSchedule[];
}

type League = 'nfl' | 'nba' | 'mlb';
type Sport = 'football' | 'basketball' | 'baseball';

type TeamConfig = {
  id: ClevelandTeamId;
  name: string;
  league: League;
  sport: Sport;
}

type ParsedGame = SportsGame & {
  startTime: number;
  completed: boolean;
  state: string | null;
}

type Score = {
  display: string;
  value: number | null;
}

const TEAMS: TeamConfig[] = [
  { id: 'browns', name: 'Browns', sport: 'football', league: 'nfl' },
  { id: 'cavaliers', name: 'Cavaliers', sport: 'basketball', league: 'nba' },
  { id: 'guardians', name: 'Guardians', sport: 'baseball', league: 'mlb' },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function getClevelandSeasonYear(league: League, now: Date): number {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;

  if (league === 'nfl' || league === 'mlb') {
    return month <= 2 ? year - 1 : year;
  }

  return month >= 7 ? year + 1 : year;
}

function parseScore(value: unknown): Score | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { display: String(value), value };
  }

  if (typeof value === 'string' && value.length > 0) {
    const numeric = Number(value);
    return { display: value, value: Number.isFinite(numeric) ? numeric : null };
  }

  if (!isRecord(value)) return null;

  const display = getString(value.displayValue)
    ?? (typeof value.value === 'number' || typeof value.value === 'string' ? String(value.value) : null);
  if (!display) return null;

  const numeric = typeof value.value === 'number' ? value.value : Number(display);
  return { display, value: Number.isFinite(numeric) ? numeric : null };
}

function parseGame(value: unknown): ParsedGame | null {
  if (!isRecord(value)) return null;

  const startsAt = getString(value.date);
  const startTime = startsAt ? Date.parse(startsAt) : Number.NaN;
  if (!startsAt || !Number.isFinite(startTime)) return null;

  const competitions = Array.isArray(value.competitions) ? value.competitions : [];
  const competition = isRecord(competitions[0]) ? competitions[0] : null;
  const competitors = Array.isArray(competition?.competitors) ? competition.competitors : [];
  const parsedCompetitors = competitors.filter(isRecord);
  const team = parsedCompetitors.find((competitor) =>
    isRecord(competitor.team) && competitor.team.abbreviation === 'CLE'
  );
  const opponent = parsedCompetitors.find((competitor) => competitor !== team);
  if (!team || !opponent || (team.homeAway !== 'home' && team.homeAway !== 'away')) return null;

  const opponentTeam = isRecord(opponent.team) ? opponent.team : {};
  const opponentName = getString(opponentTeam.shortDisplayName)
    ?? getString(opponentTeam.displayName)
    ?? getString(opponentTeam.abbreviation);
  if (!opponentName) return null;

  const teamScore = parseScore(team.score);
  const opponentScore = parseScore(opponent.score);
  const status = isRecord(competition?.status) ? competition.status : value.status;
  const statusType = isRecord(status) && isRecord(status.type) ? status.type : null;
  const completed = statusType?.completed === true;
  const state = getString(statusType?.state);

  let result: GameResult = null;
  if (teamScore?.value !== null && teamScore?.value !== undefined
    && opponentScore?.value !== null && opponentScore?.value !== undefined) {
    result = teamScore.value > opponentScore.value
      ? 'W'
      : teamScore.value < opponentScore.value ? 'L' : 'T';
  } else if (team.winner === true) {
    result = 'W';
  } else if (opponent.winner === true) {
    result = 'L';
  }

  return {
    id: getString(value.id) ?? `${startsAt}-${opponentName}`,
    startsAt,
    startTime,
    opponent: opponentName,
    homeAway: team.homeAway,
    teamScore: teamScore?.display ?? null,
    opponentScore: opponentScore?.display ?? null,
    result,
    completed,
    state,
  };
}

function toSportsGame(game: ParsedGame): SportsGame {
  return {
    id: game.id,
    startsAt: game.startsAt,
    opponent: game.opponent,
    homeAway: game.homeAway,
    teamScore: game.teamScore,
    opponentScore: game.opponentScore,
    result: game.result,
  };
}

function parseTeamRecord(payload: unknown): string | null {
  if (!isRecord(payload) || !isRecord(payload.team) || !isRecord(payload.team.record)) {
    return null;
  }
  const items = Array.isArray(payload.team.record.items) ? payload.team.record.items : [];
  const overall = items.find((item) => isRecord(item) && item.type === 'total')
    ?? items.find((item) => isRecord(item) && typeof item.summary === 'string');
  return isRecord(overall) ? getString(overall.summary) : null;
}

async function fetchTeamRecord(team: TeamConfig, seasonYear: number): Promise<string | null> {
  const url = new URL(`https://site.api.espn.com/apis/site/v2/sports/${team.sport}/${team.league}/teams/cle`);
  url.searchParams.set('season', String(seasonYear));

  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`ESPN ${team.name} record request failed with status ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload)) {
    throw new Error(`ESPN returned an invalid ${team.name} record`);
  }
  return parseTeamRecord(payload);
}

async function fetchSchedule(team: TeamConfig, seasonYear: number, seasonType: 2 | 3): Promise<ParsedGame[]> {
  const url = new URL(`https://site.api.espn.com/apis/site/v2/sports/${team.sport}/${team.league}/teams/cle/schedule`);
  url.searchParams.set('season', String(seasonYear));
  url.searchParams.set('seasontype', String(seasonType));

  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`ESPN ${team.name} schedule request failed with status ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.events)) {
    throw new Error(`ESPN returned an invalid ${team.name} schedule`);
  }

  return payload.events
    .map(parseGame)
    .filter((game): game is ParsedGame => game !== null);
}

async function fetchTeamSchedule(team: TeamConfig, now: Date): Promise<ClevelandTeamSchedule | null> {
  const seasonYear = getClevelandSeasonYear(team.league, now);
  const [regularSeason, postseason] = await Promise.all([
    fetchSchedule(team, seasonYear, 2),
    fetchSchedule(team, seasonYear, 3),
  ]);
  const uniqueGames = new Map<string, ParsedGame>();
  for (const game of [...regularSeason, ...postseason]) {
    uniqueGames.set(game.id, game);
  }
  const games = [...uniqueGames.values()].sort((a, b) => a.startTime - b.startTime);
  if (games.length === 0) return null;

  const nowTime = now.getTime();
  const firstGame = games[0]!;
  const lastGame = games[games.length - 1]!;
  const currentGame = games.find((game) => !game.completed && game.state === 'in') ?? null;

  // Schedules can include next season's games before it starts and retain
  // completed games after it ends. Only include a team while its own season
  // schedule is active, including postseason games.
  if (!currentGame && (nowTime < firstGame.startTime || nowTime > lastGame.startTime)) {
    return null;
  }

  const record = await fetchTeamRecord(team, seasonYear);
  const nextGame = games.find((game) => !game.completed && game.startTime > nowTime) ?? null;
  const lastCompletedGame = [...games].reverse().find((game) =>
    game.completed && game.startTime <= nowTime
  ) ?? null;

  return {
    id: team.id,
    name: team.name,
    record,
    nextGame: nextGame ? toSportsGame(nextGame) : null,
    currentGame: currentGame ? toSportsGame(currentGame) : null,
    lastGame: lastCompletedGame ? toSportsGame(lastCompletedGame) : null,
  };
}

export async function fetchClevelandSports(now: Date = new Date()): Promise<ClevelandSportsData> {
  const teams = await Promise.all(TEAMS.map((team) => fetchTeamSchedule(team, now)));
  return { teams: teams.filter((team): team is ClevelandTeamSchedule => team !== null) };
}
