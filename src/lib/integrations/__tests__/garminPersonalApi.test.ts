import {
  parseDailySteps,
  requestGarminAccessToken,
  requestGarminDailySteps,
} from '../garminPersonalApi';

describe('Garmin Personal API read-only requests', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('parses today’s total while keeping missing data distinct from zero', () => {
    expect(parseDailySteps([{ calendarDate: '2026-12-22', totalSteps: 6432 }], '2026-12-22')).toBe(6432);
    expect(parseDailySteps([{ calendarDate: '2026-12-22', totalSteps: 0 }], '2026-12-22')).toBe(0);
    expect(parseDailySteps([], '2026-12-22')).toBeNull();
  });

  it('selects the requested date from a multi-day response', () => {
    expect(parseDailySteps([
      { calendarDate: '2026-12-21', totalSteps: 100 },
      { calendarDate: '2026-12-22', totalSteps: 200 },
    ], '2026-12-22')).toBe(200);
  });

  it('obtains a token and reads steps using only the documented token POST and steps GET', async () => {
    const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }))
      .toString('base64url');
    const token = `header.${payload}.signature`;
    const fetchMock = jest.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(token, { status: 200 }))
      .mockResolvedValueOnce(new Response(
        JSON.stringify([{ calendarDate: '2026-12-22', totalSteps: 6432 }]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ));

    const accessToken = await requestGarminAccessToken('personal-key');
    const steps = await requestGarminDailySteps(accessToken.value, '2026-12-22');

    expect(steps).toBe(6432);
    expect(fetchMock.mock.calls.map(([, init]) => init?.method)).toEqual(['POST', 'GET']);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token',
    );
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(
      '/usersummary-service/stats/steps/daily/2026-12-22/2026-12-22',
    );
  });
});
