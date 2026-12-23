import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { connectGarminPersonalApi, GarminPersonalApiError } from '@/lib/integrations/garminPersonalApi';
import { getHouseholdTimezone } from '@/lib/householdTimezone';
import { todayKey } from '@/lib/utils/zonedDate';
import { invalidateCache } from '@/lib/cache/redis';
import { logActivity } from '@/lib/services/auditLog';
import { EncryptionKeyError } from '@/lib/utils/crypto';
import { logError } from '@/lib/utils/logError';

function errorResponse(error: unknown): NextResponse {
  if (error instanceof EncryptionKeyError) {
    return NextResponse.json(
      { error: 'Prism encryption is not configured correctly; the Garmin key was not saved.' },
      { status: 500 },
    );
  }
  if (error instanceof GarminPersonalApiError) {
    const message = error.code === 'invalid_key'
      ? 'Garmin rejected this key. Check that it is current and try again.'
      : error.code === 'rate_limited'
        ? 'Garmin rate-limited the connection check. Please wait a few minutes and try again.'
        : error.code === 'access_denied'
          ? 'Garmin did not allow access to daily steps for this key.'
          : 'Prism could not verify the Garmin connection. Please try again.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
  logError('Garmin connect failed:', error instanceof Error ? error.name : 'unknown');
  return NextResponse.json(
    { error: 'Prism could not save the Garmin connection. Please try again.' },
    { status: 500 },
  );
}

export async function POST(request: NextRequest) {
  return withAuth(async (auth) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
    }
    if (
      body === null ||
      typeof body !== 'object' ||
      !('apiKey' in body) ||
      typeof body.apiKey !== 'string' ||
      body.apiKey.trim().length === 0 ||
      body.apiKey.trim().length > 2048
    ) {
      return NextResponse.json({ error: 'Enter a valid Garmin Personal API key.' }, { status: 400 });
    }

    try {
      const date = todayKey(await getHouseholdTimezone());
      await connectGarminPersonalApi(body.apiKey.trim(), date);
      await invalidateCache('garmin:steps:*');
      logActivity({
        userId: auth.userId,
        action: 'create',
        entityType: 'integration',
        summary: 'Connected Garmin Personal API (read-only steps)',
      });
      return NextResponse.json({ connected: true });
    } catch (error) {
      return errorResponse(error);
    }
  }, {
    permission: 'canModifySettings',
    rateLimit: { feature: 'garmin-connect', limit: 5, windowSeconds: 300 },
  });
}
