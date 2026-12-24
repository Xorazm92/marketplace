import { startOfTashkentDay } from './tashkent-day';

describe('startOfTashkentDay', () => {
  it('server UTC da bo\'lsa ham kun Toshkent yarim tunida boshlanadi', () => {
    // Toshkentda 24-dekabr 02:30 — UTC da hali 23-dekabr.
    expect(startOfTashkentDay(new Date('2026-12-23T21:30:00Z')).toISOString()).toBe('2026-12-23T19:00:00.000Z');
    // Toshkentda 24-dekabr 23:59.
    expect(startOfTashkentDay(new Date('2026-12-24T18:59:59Z')).toISOString()).toBe('2026-12-23T19:00:00.000Z');
    // Aynan yarim tun — yangi kun.
    expect(startOfTashkentDay(new Date('2026-12-24T19:00:00Z')).toISOString()).toBe('2026-12-24T19:00:00.000Z');
  });
});
