/**
 * @jest-environment node
 */

jest.mock('@/lib/auth', () => ({
  getDisplayAuth: jest.fn(async () => ({ userId: 'display', role: 'guest' })),
}));
jest.mock('@/lib/cache/redis', () => ({
  getCached: async (_key: string, fetcher: () => Promise<unknown>) => fetcher(),
}));
jest.mock('@/lib/householdTimezone', () => ({
  getHouseholdTimezone: jest.fn(async () => 'Pacific/Kiritimati'),
}));
jest.mock('@/lib/integrations/garminPersonalApi', () => ({
  GarminPersonalApiError: class GarminPersonalApiError extends Error {
    constructor(readonly code: string) { super(code); }
  },
  getGarminDailySteps: jest.fn(async (date: string) => ({
    connected: true,
    date,
    steps: 6432,
  })),
}));
jest.mock('@/lib/utils/logError', () => ({ logError: jest.fn() }));

import { getGarminDailySteps } from '@/lib/integrations/garminPersonalApi';
import { GET } from '../route';

describe('GET /api/garmin/steps', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('uses the household date when requesting steps and includes the fixed goal', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-22T10:00:00.000Z'));

    const response = await GET();
    const body = await response.json();

    expect(getGarminDailySteps).toHaveBeenCalledWith('2026-12-23');
    expect(body).toEqual({
      connected: true,
      date: '2026-12-23',
      steps: 6432,
      goal: 10_000,
    });
  });
});
