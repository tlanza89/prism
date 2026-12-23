import { NextResponse } from 'next/server';
import { getCached } from '@/lib/cache/redis';
import { fetchClevelandSports } from '@/lib/integrations/clevelandSports';
import { logError } from '@/lib/utils/logError';

const SPORTS_CACHE_TTL = 15 * 60;

export async function GET() {
  try {
    const data = await getCached(
      'sports:cleveland:v3',
      () => fetchClevelandSports(),
      SPORTS_CACHE_TTL,
    );

    return NextResponse.json(data);
  } catch (error) {
    logError('Cleveland sports API error:', error);
    return NextResponse.json(
      { error: 'Unable to load Cleveland sports schedules' },
      { status: 502 },
    );
  }
}
