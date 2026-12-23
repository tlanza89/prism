import { NextResponse } from 'next/server';
import { getDisplayAuth } from '@/lib/auth';
import { getCached } from '@/lib/cache/redis';
import { getHouseholdTimezone } from '@/lib/householdTimezone';
import {
  GarminPersonalApiError,
  getGarminDailySteps,
} from '@/lib/integrations/garminPersonalApi';
import { logError } from '@/lib/utils/logError';
import { todayKey } from '@/lib/utils/zonedDate';

const CACHE_TTL_SECONDS = 5 * 60;

function errorMessage(error: unknown): string {
  if (!(error instanceof GarminPersonalApiError)) {
    return 'Could not load Garmin steps right now.';
  }
  switch (error.code) {
    case 'invalid_key':
      return 'Your Garmin Personal API key is expired or no longer valid. Reconnect it in Settings.';
    case 'rate_limited':
      return 'Garmin rate-limited the request. Steps will retry shortly.';
    case 'access_denied':
      return 'Garmin did not allow access to daily steps. Check the Personal API key.';
    default:
      return 'Could not load Garmin steps right now.';
  }
}

export async function GET() {
  const auth = await getDisplayAuth();
  if (!auth) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  try {
    const date = todayKey(await getHouseholdTimezone());
    const steps = await getCached(
      `garmin:steps:${date}`,
      () => getGarminDailySteps(date),
      CACHE_TTL_SECONDS,
    );
    return NextResponse.json({ ...steps, goal: 10_000 });
  } catch (error) {
    if (!(error instanceof GarminPersonalApiError)) {
      logError('Garmin steps request failed:', error instanceof Error ? error.name : 'unknown');
    }
    return NextResponse.json({ error: errorMessage(error) }, { status: 502 });
  }
}
