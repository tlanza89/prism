'use client';

/** Wraps a weather readout: tapping it shows the next 24 hours. */
import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { useTimeFormat } from '@/components/providers';
import { useNow } from '@/lib/hooks/useNow';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Cloud, CloudRain, CloudSnow, CloudSun, Sun, Zap } from 'lucide-react';
import { formatDisplayHour } from '@/lib/utils/timeFormat';
import { cn } from '@/lib/utils';
import type { WeatherData } from '@/components/widgets/WeatherWidget';

const ICONS = { sunny: Sun, 'partly-cloudy': CloudSun, cloudy: Cloud, rainy: CloudRain, snowy: CloudSnow, stormy: Zap };

function HourIcon({ condition }: { condition: keyof typeof ICONS }) {
  const Icon = ICONS[condition] ?? Cloud;
  return <Icon className="h-6 w-6" aria-hidden />;
}

export function HourlyForecastTap({ weather, className, children }: {
  weather: Pick<WeatherData, 'hourly' | 'timezone'>;
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations('weather');
  const { timeFormat } = useTimeFormat();
  const nowMs = useNow().getTime();
  const [open, setOpen] = useState(false);
  const hours = (weather.hourly ?? [])
    .filter((h) => h.time.getTime() + 60 * 60_000 > nowMs)
    .slice(0, 24);

  if (hours.length === 0) return <div className={className}>{children}</div>;

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label={t('showHourly')}
        className={cn('cursor-pointer', className)}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true); }
        }}
        data-hourly-tap
      >
        {children}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto">
          <DialogTitle>{t('hourlyTitle', { count: hours.length })}</DialogTitle>
          <DialogDescription>{t('hourlyHint')}</DialogDescription>
          <ol className="grid grid-cols-4 gap-2 sm:grid-cols-6" data-hourly-list>
            {hours.map((h, i) => (
              <li key={h.time.toISOString()} className={cn('flex flex-col items-center gap-1 rounded-lg py-2', i === 0 ? 'bg-primary/10' : 'bg-muted/40')}>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {i === 0 ? t('now') : formatDisplayHour(h.time, timeFormat, { compact: true }, weather.timezone).toLowerCase()}
                </span>
                <HourIcon condition={h.condition} />
                <span className="text-base font-semibold tabular-nums">{Math.round(h.temp)}°</span>
                <span className="text-xs text-blue-500 tabular-nums">{Math.round(h.precipProbability ?? 0)}%</span>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
