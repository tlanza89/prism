'use client';

import * as React from 'react';
import Link from 'next/link';
import { Footprints } from 'lucide-react';
import { useFetch } from '@/lib/hooks/useFetch';
import { WidgetContainer, WidgetEmpty } from './WidgetContainer';

interface GarminStepsResponse {
  connected: boolean;
  date: string;
  steps: number | null;
  goal: number;
}

interface GarminStepsWidgetProps {
  className?: string;
}

export const GarminStepsWidget = React.memo(function GarminStepsWidget({
  className,
}: GarminStepsWidgetProps) {
  const { data, loading, error } = useFetch<GarminStepsResponse | null>({
    url: '/api/garmin/steps',
    initialData: null,
    refreshInterval: 5 * 60 * 1000,
    label: 'Garmin steps',
  });

  const steps = data?.steps ?? null;
  const goal = data?.goal ?? 10_000;
  const percent = steps === null ? 0 : Math.round((steps / goal) * 100);
  const fillPercent = Math.min(100, percent);
  const title = steps === null
    ? "Tony's Steps Today"
    : `Tony's Steps Today: ${steps.toLocaleString()}`;

  return (
    <WidgetContainer
      title={title}
      widgetType="garminSteps"
      icon={<Footprints className="h-4 w-4" />}
      loading={loading}
      error={error}
      className={className}
    >
      {!data?.connected ? (
        <WidgetEmpty
          icon={<Footprints className="h-8 w-8" />}
          message="Connect Garmin to show today's steps"
          action={
            <Link
              href="/settings?section=integrations#garmin"
              className="text-sm text-primary hover:underline"
            >
              Set up Garmin →
            </Link>
          }
        />
      ) : steps === null ? (
        <WidgetEmpty
          icon={<Footprints className="h-8 w-8" />}
          message="No step data reported for today yet"
        />
      ) : (
        <div className="flex h-full items-center gap-3 p-3">
          <div
            role="progressbar"
            aria-label="Daily step goal progress"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(steps, goal)}
            aria-valuetext={`${steps.toLocaleString()} steps, ${percent}% of ${goal.toLocaleString()} goal`}
            className="h-3 flex-1 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${fillPercent}%` }}
            />
          </div>
          <span className="w-12 shrink-0 text-right text-sm font-semibold tabular-nums">
            {percent}%
          </span>
        </div>
      )}
    </WidgetContainer>
  );
});
