import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { disconnectGarminPersonalApi } from '@/lib/integrations/garminPersonalApi';
import { invalidateCache } from '@/lib/cache/redis';
import { logActivity } from '@/lib/services/auditLog';
import { logError } from '@/lib/utils/logError';

export async function DELETE() {
  return withAuth(async (auth) => {
    try {
      await disconnectGarminPersonalApi();
      await invalidateCache('garmin:steps:*');
      logActivity({
        userId: auth.userId,
        action: 'delete',
        entityType: 'integration',
        summary: 'Disconnected Garmin Personal API',
      });
      return NextResponse.json({ disconnected: true });
    } catch (error) {
      logError('Garmin disconnect failed:', error instanceof Error ? error.name : 'unknown');
      return NextResponse.json({ error: 'Failed to disconnect Garmin.' }, { status: 500 });
    }
  }, { permission: 'canModifySettings' });
}
