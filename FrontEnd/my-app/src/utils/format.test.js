import { auctionStatus, formatArea, formatINR, timeParts } from './format';

describe('formatINR', () => {
    test('formats rupees with Indian grouping', () => {
        expect(formatINR(1500000)).toBe('₹15,00,000');
    });
    test('compact amounts use L / Cr / K', () => {
        expect(formatINR(2500000, { compact: true })).toBe('₹25 L');
        expect(formatINR(30000000, { compact: true })).toBe('₹3 Cr');
        expect(formatINR(4500, { compact: true })).toBe('₹4.5 K');
    });
    test('empty or invalid values show a dash', () => {
        expect(formatINR('')).toBe('—');
        expect(formatINR(null)).toBe('—');
        expect(formatINR('abc')).toBe('—');
    });
});

describe('formatArea', () => {
    test('joins value and unit', () => {
        expect(formatArea(5, 'acres')).toBe('5 acres');
    });
    test('missing area shows a dash', () => {
        expect(formatArea('', 'acres')).toBe('—');
    });
});

describe('auctionStatus', () => {
    const now = new Date('2026-06-15T12:00:00Z').getTime();
    const day = 86400000;
    const base = { approved: true, startDate: new Date(now - day), endDate: new Date(now + day) };

    test('unapproved auctions are pending', () => {
        expect(auctionStatus({ ...base, approved: false }, now)).toBe('pending');
    });
    test('before the start date it is upcoming', () => {
        expect(auctionStatus({ ...base, startDate: new Date(now + day), endDate: new Date(now + 2 * day) }, now)).toBe('upcoming');
    });
    test('between start and end it is live', () => {
        expect(auctionStatus(base, now)).toBe('live');
    });
    test('after the end without a result it is ended', () => {
        expect(auctionStatus({ ...base, endDate: new Date(now - 1000) }, now)).toBe('ended');
    });
    test('with a final bid and winner it is finalized', () => {
        expect(auctionStatus({ ...base, endDate: new Date(now - 1000), finalBid: 5000, bidderName: 'Ravi' }, now)).toBe('finalized');
    });
});

describe('timeParts', () => {
    test('splits the remaining time', () => {
        const now = 0;
        expect(timeParts(((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000, now)).toEqual(expect.objectContaining({ days: 2, hours: 3, minutes: 4, seconds: 5 }));
    });
    test('returns null once passed', () => {
        expect(timeParts(1000, 2000)).toBeNull();
    });
});
