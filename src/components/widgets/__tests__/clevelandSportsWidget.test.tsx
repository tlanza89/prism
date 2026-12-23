/**
 * @jest-environment jsdom
 */

import * as React from 'react';
import { render, screen } from '@testing-library/react';
import { useFetch } from '@/lib/hooks/useFetch';

jest.mock('@/lib/hooks/useFetch', () => ({ useFetch: jest.fn() }));
jest.mock('@/components/providers/TimeFormatProvider', () => ({
  useTimeFormat: () => ({ timeFormat: '12h', displayTimezone: 'America/New_York' }),
}));
jest.mock('../WidgetContainer', () => ({
  WidgetContainer: ({ children, title }: React.PropsWithChildren<{ title: string }>) => (
    <section><h2>{title}</h2>{children}</section>
  ),
  WidgetEmpty: ({ message }: { message: string }) => <p>{message}</p>,
}));

import { ClevelandSportsWidget } from '../ClevelandSportsWidget';

const mockUseFetch = jest.mocked(useFetch);

describe('ClevelandSportsWidget', () => {
  it('shows next game and last result for active teams only', () => {
    mockUseFetch.mockReturnValue({
      data: {
        teams: [{
          id: 'browns',
          name: 'Browns',
          record: '8-6',
          nextGame: {
            id: 'next',
            startsAt: '2026-12-27T18:00:00Z',
            opponent: 'Ravens',
            homeAway: 'away',
            teamScore: null,
            opponentScore: null,
            result: null,
          },
          currentGame: null,
          lastGame: {
            id: 'last',
            startsAt: '2026-12-20T18:00:00Z',
            opponent: 'Giants',
            homeAway: 'away',
            teamScore: '13',
            opponentScore: '21',
            result: 'L',
          },
        }],
      },
      loading: false,
      error: null,
      refresh: jest.fn(),
      setData: jest.fn(),
    });

    render(<ClevelandSportsWidget />);

    expect(screen.getByRole('heading', { name: 'Cleveland Sports' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Browns (8-6)' })).toBeTruthy();
    const teamRow = document.querySelector('[data-sports-team="browns"]');
    expect(teamRow?.textContent).toContain('Sun, Dec 27');
    expect(teamRow?.textContent).toContain('at Ravens');
    expect(teamRow?.textContent).toContain('L 13–21');
    expect(teamRow?.textContent).toContain('at Giants');
  });

  it('shows no stale team rows when all seasons are over', () => {
    mockUseFetch.mockReturnValue({
      data: { teams: [] },
      loading: false,
      error: null,
      refresh: jest.fn(),
      setData: jest.fn(),
    });

    render(<ClevelandSportsWidget />);

    expect(screen.getByText('No Cleveland teams are in season right now')).toBeTruthy();
  });
});
