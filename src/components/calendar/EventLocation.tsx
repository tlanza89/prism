'use client';

/**
 * The event's location as a way to get there. A web page cannot read the
 * device's default map app, so the first tap asks and the answer is kept on
 * this device. A location that is already a link (a video call) just opens.
 */
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type MapsApp = 'apple' | 'google';
const STORAGE_KEY = 'prism:maps-app';

export function mapsUrl(app: MapsApp, location: string): string {
  const q = encodeURIComponent(location);
  return app === 'google'
    ? `https://www.google.com/maps/search/?api=1&query=${q}`
    : `https://maps.apple.com/?q=${q}`;
}

function savedMapsApp(): MapsApp | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'apple' || saved === 'google' ? saved : null;
  } catch {
    return null; // storage blocked: ask each time
  }
}

export function EventLocation({ location }: { location: string }) {
  const t = useTranslations('calendar.event');
  // Only ever mounted inside an opened dialog, so reading storage here is safe.
  const [app, setApp] = useState<MapsApp | null>(savedMapsApp);
  const [choosing, setChoosing] = useState(false);

  const remember = (next: MapsApp) => {
    setApp(next);
    setChoosing(false);
    try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* not saved */ }
  };

  const link = (href: string, label: string, onClick?: () => void) => (
    <Button asChild variant="outline" className="h-auto min-h-11 whitespace-normal text-left">
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick}>
        <MapPin className="mr-2 h-4 w-4 shrink-0" aria-hidden />
        {label}
      </a>
    </Button>
  );

  const trimmed = location.trim();
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return <div className="flex" data-event-location>{link(trimmed, t('openLink'))}</div>;
  }

  if (app && !choosing) {
    return (
      <div className="flex flex-wrap items-center gap-2" data-event-location>
        {link(mapsUrl(app, trimmed), trimmed)}
        <Button variant="ghost" size="sm" onClick={() => setChoosing(true)}>{t('changeMapsApp')}</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2" data-event-location>
      {link(mapsUrl('apple', trimmed), t('appleMaps'), () => remember('apple'))}
      {link(mapsUrl('google', trimmed), t('googleMaps'), () => remember('google'))}
    </div>
  );
}
