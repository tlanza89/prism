'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { Trophy } from 'lucide-react';
import { useTimeFormat } from '@/components/providers';
import { useFetch } from '@/lib/hooks/useFetch';
import { formatDisplayTime, toDisplayDate } from '@/lib/utils/timeFormat';
import type { ClevelandSportsData, ClevelandTeamSchedule, SportsGame } from '@/lib/integrations/clevelandSports';
import { WidgetContainer, WidgetEmpty } from './WidgetContainer';

type ClevelandSportsWidgetProps = {
  className?: string;
  compact?: boolean;
}

function formatGameTime(startsAt: string, timeFormat: '12h' | '24h', timeZone?: string): string {
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) return 'Time unavailable';
  return `${format(toDisplayDate(date, timeZone), 'EEE, MMM d')} · ${formatDisplayTime(date, timeFormat, {}, timeZone)}`;
}

function GameLocation({ game }: { game: SportsGame }) {
  return <>{game.homeAway === 'home' ? 'vs.' : 'at'} {game.opponent}</>;
}

function TeamScheduleRow({
  team,
  timeFormat,
  timeZone,
  compact,
}: {
  team: ClevelandTeamSchedule;
  timeFormat: '12h' | '24h';
  timeZone?: string;
  compact: boolean;
}) {
  const last = team.lastGame;
  const result = last?.result ? `${last.result} ` : '';
  const score = last ? `${last.teamScore ?? '—'}–${last.opponentScore ?? '—'}` : null;

  return (
    <section
      data-sports-team={team.id}
      className={`min-w-0 border-b border-border last:border-0 ${compact ? 'space-y-1 py-1.5' : 'space-y-2 py-2.5'}`}
    >
      <h3 className="font-semibold">
        {team.name}{team.record ? ` (${team.record})` : ''}
      </h3>
      <p className="text-sm">
        <span className="text-muted-foreground">Next: </span>
        {team.currentGame ? (
          <>In progress · <GameLocation game={team.currentGame} /></>
        ) : team.nextGame ? (
          <>{formatGameTime(team.nextGame.startsAt, timeFormat, timeZone)} · <GameLocation game={team.nextGame} /></>
        ) : (
          'No upcoming game scheduled'
        )}
      </p>
      <p className="text-sm">
        <span className="text-muted-foreground">Last: </span>
        {last && score
          ? <>{result}{score} · <GameLocation game={last} /></>
          : 'No completed game yet'}
      </p>
    </section>
  );
}

export const ClevelandSportsWidget = React.memo(function ClevelandSportsWidget({
  className,
  compact = false,
}: ClevelandSportsWidgetProps) {
  const { timeFormat, displayTimezone } = useTimeFormat();
  const { data, loading, error } = useFetch<ClevelandSportsData | null>({
    url: '/api/sports/cleveland',
    initialData: null,
    refreshInterval: 15 * 60 * 1000,
    label: 'Cleveland sports schedules',
  });
  const teams = data?.teams ?? [];

  return (
    <WidgetContainer
      title="Cleveland Sports"
      widgetType="clevelandSports"
      icon={<Trophy className="h-4 w-4" />}
      loading={loading}
      error={error}
      className={className}
    >
      {teams.length === 0 ? (
        <WidgetEmpty
          icon={<Trophy className="h-8 w-8" />}
          message="No Cleveland teams are in season right now"
        />
      ) : (
        <div className={compact ? 'space-y-1' : 'divide-y divide-border'}>
          {teams.map((team) => (
            <TeamScheduleRow
              key={team.id}
              team={team}
              timeFormat={timeFormat}
              timeZone={displayTimezone}
              compact={compact}
            />
          ))}
        </div>
      )}
    </WidgetContainer>
  );
});
