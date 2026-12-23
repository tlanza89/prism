/**
 * @jest-environment jsdom
 */
import { renderHook } from '@testing-library/react';
import { useMobileCardOrder } from '../useMobileCardOrder';

describe('useMobileCardOrder', () => {
  beforeEach(() => localStorage.clear());

  it('includes Garmin Steps and Cleveland Sports in the default phone card order', () => {
    const { result } = renderHook(() => useMobileCardOrder());

    expect(result.current.order).toContain('garminSteps');
    expect(result.current.order).toContain('clevelandSports');
  });
});
