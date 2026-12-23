/**
 * @jest-environment jsdom
 */

import * as React from 'react';
import { render, screen } from '@testing-library/react';
import { useFetch } from '@/lib/hooks/useFetch';

jest.mock('@/lib/hooks/useFetch', () => ({ useFetch: jest.fn() }));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...props }: React.PropsWithChildren<{ href: string }>) =>
    <a href={href} {...props}>{children}</a>,
}));
jest.mock('../WidgetContainer', () => ({
  WidgetContainer: ({ children, title }: React.PropsWithChildren<{ title: string }>) => (
    <section><h2>{title}</h2>{children}</section>
  ),
  WidgetEmpty: ({ message, action }: { message: string; action?: React.ReactNode }) => (
    <div><p>{message}</p>{action}</div>
  ),
}));

import { GarminStepsWidget } from '../GarminStepsWidget';

const mockUseFetch = jest.mocked(useFetch);

describe('GarminStepsWidget', () => {
  it('shows Tony’s steps, caps the bar at the goal, and keeps the actual percentage', () => {
    mockUseFetch.mockReturnValue({
      data: { connected: true, date: '2026-12-22', steps: 12_345, goal: 10_000 },
      loading: false,
      error: null,
      refresh: jest.fn(),
      setData: jest.fn(),
    });

    render(<GarminStepsWidget />);

    expect(screen.getByRole('heading').textContent).toBe("Tony's Steps Today: 12,345");
    expect(screen.getByText('123%')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('10000');
    expect((screen.getByRole('progressbar').firstElementChild as HTMLElement).style.width).toBe('100%');
  });

  it('offers the Garmin settings link when no account is connected', () => {
    mockUseFetch.mockReturnValue({
      data: { connected: false, date: '2026-12-22', steps: null, goal: 10_000 },
      loading: false,
      error: null,
      refresh: jest.fn(),
      setData: jest.fn(),
    });

    render(<GarminStepsWidget />);

    expect(screen.getByText("Connect Garmin to show today's steps")).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Set up Garmin →' }).getAttribute('href'))
      .toBe('/settings?section=integrations#garmin');
  });
});
