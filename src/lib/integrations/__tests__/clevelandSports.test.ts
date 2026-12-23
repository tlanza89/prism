import { fetchClevelandSports, getClevelandSeasonYear } from '../clevelandSports';

function game({
  id,
  date,
  home,
  away,
  homeScore,
  awayScore,
  completed,
}: {
  id: string;
  date: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  completed: boolean;
}) {
  const name = (abbreviation: string) => abbreviation === 'CLE' ? 'Cavaliers' : abbreviation;
  return {
    id,
    date,
    competitions: [{
      status: { type: { completed, state: completed ? 'post' : 'pre' } },
      competitors: [
        {
          homeAway: 'home',
          team: { abbreviation: home, shortDisplayName: name(home) },
          score: { value: homeScore, displayValue: String(homeScore) },
        },
        {
          homeAway: 'away',
          team: { abbreviation: away, shortDisplayName: name(away) },
          score: { value: awayScore, displayValue: String(awayScore) },
        },
      ],
    }],
  };
}

describe('Cleveland sports schedules', () => {
  afterEach(() => jest.restoreAllMocks());

  it('uses the right season year for each league across season boundaries', () => {
    expect(getClevelandSeasonYear('nfl', new Date('2027-01-15T12:00:00Z'))).toBe(2026);
    expect(getClevelandSeasonYear('nba', new Date('2026-12-23T12:00:00Z'))).toBe(2027);
    expect(getClevelandSeasonYear('nba', new Date('2027-07-15T12:00:00Z'))).toBe(2028);
    expect(getClevelandSeasonYear('mlb', new Date('2027-02-15T12:00:00Z'))).toBe(2026);
    expect(getClevelandSeasonYear('mlb', new Date('2027-03-15T12:00:00Z'))).toBe(2027);
  });

  it('returns recent and upcoming games only for teams whose season is active', async () => {
    const schedules: Record<string, unknown[]> = {
      'nfl:2026:2': [
        game({ id: 'browns-last', date: '2026-12-20T18:00:00Z', home: 'NYG', away: 'CLE', homeScore: 21, awayScore: 13, completed: true }),
        game({ id: 'browns-next', date: '2026-12-27T18:00:00Z', home: 'BAL', away: 'CLE', homeScore: 0, awayScore: 0, completed: false }),
      ],
      'nba:2027:2': [
        game({ id: 'cavs-last', date: '2026-12-22T00:00:00Z', home: 'CLE', away: 'IND', homeScore: 124, awayScore: 120, completed: true }),
        game({ id: 'cavs-next', date: '2026-12-24T00:00:00Z', home: 'WSH', away: 'CLE', homeScore: 0, awayScore: 0, completed: false }),
      ],
      'mlb:2026:2': [
        game({ id: 'guardians-last', date: '2026-09-27T19:10:00Z', home: 'KC', away: 'CLE', homeScore: 3, awayScore: 2, completed: true }),
      ],
    };

    jest.spyOn(global, 'fetch').mockImplementation(async (input) => {
      const url = new URL(input.toString());
      if (url.pathname.endsWith('/teams/cle')) {
        const record = url.pathname.includes('/nfl/') ? '8-6' : '13-17';
        return new Response(JSON.stringify({
          team: { record: { items: [{ type: 'total', summary: record }] } },
        }), { status: 200 });
      }
      const key = `${url.pathname.split('/')[6]}:${url.searchParams.get('season')}:${url.searchParams.get('seasontype')}`;
      const events = schedules[key] ?? [];
      return new Response(JSON.stringify({ events }), { status: 200 });
    });

    const data = await fetchClevelandSports(new Date('2026-12-23T12:00:00Z'));

    expect(data.teams.map((team) => team.id)).toEqual(['browns', 'cavaliers']);
    expect(data.teams[0]).toMatchObject({ record: '8-6' });
    expect(data.teams[0]?.lastGame).toMatchObject({
      opponent: 'NYG',
      teamScore: '13',
      opponentScore: '21',
      result: 'L',
    });
    expect(data.teams[0]?.nextGame).toMatchObject({
      opponent: 'BAL',
      homeAway: 'away',
    });
    expect(data.teams[0]?.nextGame).not.toHaveProperty('startTime');
    expect(data.teams[0]?.nextGame).not.toHaveProperty('completed');
    expect(data.teams[1]).toMatchObject({ record: '13-17' });
    expect(data.teams[1]?.lastGame).toMatchObject({
      opponent: 'IND',
      teamScore: '124',
      opponentScore: '120',
      result: 'W',
    });
  });
});
