import { describe, it, expect } from 'vitest';
import { isPeakWeek, suggestPrice } from '../src/services/pricing.service.js';

describe('suggestPrice', () => {
  it('uses the $18/hr base rate when nothing else applies', () => {
    expect(suggestPrice({ hours: 3, date: '2027-03-10T15:00:00Z' })).toMatchObject({
      perHour: 18,
      perHelper: 54,
      low: 49,
      high: 59,
      peakWeek: false,
      reason: 'Based on 3 hrs.',
    });
  });

  it('adds $2/hr per flight of stairs, capped at 4 flights', () => {
    expect(suggestPrice({ hours: 1, stairsFloors: 3 }).perHour).toBe(24);
    expect(suggestPrice({ hours: 1, stairsFloors: 10 }).perHour).toBe(26);
  });

  it('adds $4/hr when a vehicle is needed', () => {
    expect(suggestPrice({ hours: 1, vehicleNeeded: true }).perHour).toBe(22);
  });

  it('adds $3/hr in a peak week and explains every factor', () => {
    const s = suggestPrice({ hours: 3, stairsFloors: 3, date: '2027-05-15T15:00:00Z' });
    expect(s).toMatchObject({ perHour: 27, perHelper: 81, low: 76, high: 86, peakWeek: true });
    expect(s.reason).toBe('Based on 3 hrs, 3 flights of stairs and move-out week demand.');
  });

  it('computes the total for all helpers', () => {
    expect(suggestPrice({ hours: 2, helpers: 3 }).total).toBe(108);
  });

  it('rounds and never suggests less than $1', () => {
    const s = suggestPrice({ hours: 0.5 });
    expect(s.perHelper).toBe(9);
    expect(s.low).toBe(4);
    expect(suggestPrice({ hours: 1, stairsFloors: 1 }).reason).toBe(
      'Based on 1 hr and 1 flight of stairs.',
    );
  });
});

describe('isPeakWeek (Champaign time)', () => {
  it.each([
    ['2027-05-01T12:00:00-05:00', true],
    ['2027-05-20T23:30:00-05:00', true], // still May 20 in Champaign, already May 21 in UTC
    ['2027-05-21T09:00:00-05:00', false],
    ['2027-08-09T12:00:00-05:00', false],
    ['2027-08-10T08:00:00-05:00', true],
    ['2027-08-31T22:00:00-05:00', true],
    ['2027-09-01T09:00:00-05:00', false],
    ['2027-12-15T12:00:00-06:00', false],
  ])('%s -> %s', (date, expected) => {
    expect(isPeakWeek(date)).toBe(expected);
  });

  it('handles missing or invalid dates', () => {
    expect(isPeakWeek(undefined)).toBe(false);
    expect(isPeakWeek('not a date')).toBe(false);
  });
});