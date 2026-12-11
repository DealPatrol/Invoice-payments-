import { describe, expect, it } from 'vitest';
import { inQuietHours, nextAllowedSendAt, resolveTimeZone } from '@/lib/sms/quiet-hours';

describe('SMS quiet hours', () => {
  it('blocks 8:00pm through 7:59am in the customer timezone and allows 8:00am', () => {
    const zone = 'America/New_York';
    expect(inQuietHours(zone, new Date('2026-06-15T23:59:00Z'))).toBe(false); // 7:59pm EDT
    expect(inQuietHours(zone, new Date('2026-06-16T00:00:00Z'))).toBe(true); // 8:00pm EDT
    expect(inQuietHours(zone, new Date('2026-06-15T11:59:00Z'))).toBe(true); // 7:59am EDT
    expect(inQuietHours(zone, new Date('2026-06-15T12:00:00Z'))).toBe(false); // 8:00am EDT
  });

  it('uses the customer timezone, then the owner timezone, then Chicago', () => {
    const eveningOnTheWestCoast = new Date('2026-06-16T02:30:00Z'); // 7:30pm PDT, 10:30pm EDT
    expect(inQuietHours(resolveTimeZone('America/Los_Angeles', 'America/New_York'), eveningOnTheWestCoast)).toBe(false);
    expect(inQuietHours(resolveTimeZone('Not/AZone', 'America/Los_Angeles'), eveningOnTheWestCoast)).toBe(false);
    expect(inQuietHours(resolveTimeZone(null, 'America/New_York'), eveningOnTheWestCoast)).toBe(true);
    expect(resolveTimeZone('nope', 'also-nope')).toBe('America/Chicago');
    expect(inQuietHours('America/Chicago', new Date('2026-06-15T12:30:00Z'))).toBe(true); // 7:30am CDT
    expect(inQuietHours('America/Chicago', new Date('2026-06-15T13:00:00Z'))).toBe(false); // 8:00am CDT
  });

  it('defers a quiet-hours send to the next 8:00am local', () => {
    const zone = 'America/New_York';
    expect(nextAllowedSendAt(new Date('2026-06-15T01:00:00Z'), zone).toISOString()).toBe('2026-06-15T12:00:00.000Z'); // 9pm -> 8am
    expect(nextAllowedSendAt(new Date('2026-06-15T11:00:00Z'), zone).toISOString()).toBe('2026-06-15T12:00:00.000Z'); // 7am -> 8am
    const afternoon = new Date('2026-06-15T18:00:00Z'); // 2pm EDT
    expect(nextAllowedSendAt(afternoon, zone)).toBe(afternoon);
  });
});
