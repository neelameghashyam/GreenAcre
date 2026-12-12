import { amountInWords, buildReceipt, formatAmount, formatReceiptDate, receiptErrors, receiptFileName, toPaise } from './receipt';

const form = {
    ownerName: 'Ramesh Kumar Reddy',
    ownerPan: '',
    ownerAddress: 'Plot 14, Jubilee Hills,\nHyderabad 500033',
    tenantName: 'Anita Sharma',
    rentedAddress: 'Survey 45/2, Medak',
    rentAmount: '1,25,000',
    paymentMode: 'bank',
    startDate: '2026-11-01',
    endDate: '2026-11-30',
};

describe('toPaise', () => {
    test.each([
        ['15000', 1500000],
        ['1,25,000', 12500000],
        ['₹ 1,25,000.5', 12500050],
        ['99.50', 9950],
        ['0', 0],
    ])('reads %s', (value, paise) => expect(toPaise(value)).toBe(paise));

    test.each(['', 'abc', '-5', '1.234', '1e5', '12.', undefined])('rejects %s', (value) => expect(toPaise(value)).toBeNull());
});

describe('amounts', () => {
    test.each([
        ['1', '₹1', 'Rupee One Only'],
        ['15', '₹15', 'Rupees Fifteen Only'],
        ['100', '₹100', 'Rupees One Hundred Only'],
        ['1001', '₹1,001', 'Rupees One Thousand One Only'],
        ['125000', '₹1,25,000', 'Rupees One Lakh Twenty-Five Thousand Only'],
        ['10000000', '₹1,00,00,000', 'Rupees One Crore Only'],
        ['999999999', '₹99,99,99,999', 'Rupees Ninety-Nine Crore Ninety-Nine Lakh Ninety-Nine Thousand Nine Hundred Ninety-Nine Only'],
        ['99.50', '₹99.50', 'Rupees Ninety-Nine and Fifty Paise Only'],
        ['0.05', '₹0.05', 'Five Paise Only'],
    ])('%s', (value, figures, words) => {
        expect(formatAmount(toPaise(value))).toBe(figures);
        expect(amountInWords(toPaise(value))).toBe(words);
    });
});

describe('receiptErrors', () => {
    const error = (change) => receiptErrors({ ...form, ...change });

    test('a complete form has none, with or without a PAN', () => {
        expect(error({})).toEqual({});
        expect(error({ ownerPan: 'abcpr1234k' })).toEqual({});
    });
    test('an empty form lists every field except the PAN', () => {
        const empty = Object.fromEntries(Object.keys(form).map((k) => [k, '']));
        expect(Object.keys(receiptErrors(empty)).sort()).toEqual(Object.keys(form).filter((k) => k !== 'ownerPan').sort());
    });
    test('a wrong PAN', () => expect(error({ ownerPan: 'ABC123' })).toHaveProperty('ownerPan'));
    test.each(['0', 'abc', '1.234', '1000000000'])('amount %s', (rentAmount) => expect(error({ rentAmount })).toHaveProperty('rentAmount'));
    test.each(['అనిత', 'अनिता', 'Anita 😀'])('letters the PDF font lacks: %s', (tenantName) => {
        expect(error({ tenantName }).tenantName).toBe('Please use English letters');
    });
    test('accented letters and curly quotes are fine', () => expect(error({ tenantName: 'José D’Souza – HUF' })).toEqual({}));
    test('end before start', () => expect(error({ endDate: '2026-10-31' })).toHaveProperty('endDate'));
});

describe('buildReceipt', () => {
    test('formats every value', () => {
        expect(buildReceipt(form)).toMatchObject({
            amount: '₹1,25,000',
            period: '1 Nov 2026 – 30 Nov 2026',
            ownerAddress: 'Plot 14, Jubilee Hills, Hyderabad 500033',
            paidBy: 'by bank transfer',
            needsStamp: false,
        });
        expect(formatReceiptDate('')).toBe('');
    });
    test('only cash above ₹5,000 needs a stamp', () => {
        const stamp = (rentAmount, paymentMode) => buildReceipt({ ...form, rentAmount, paymentMode }).needsStamp;
        expect(stamp('5000', 'cash')).toBe(false);
        expect(stamp('5000.01', 'cash')).toBe(true);
        expect(stamp('125000', 'upi')).toBe(false);
    });
});

describe('receiptFileName', () => {
    test('uses the tenant and the period', () => {
        expect(receiptFileName(form)).toBe('Rent-Receipt-Anita-Sharma-Nov-2026.pdf');
        expect(receiptFileName({ ...form, endDate: '2027-03-31' })).toBe('Rent-Receipt-Anita-Sharma-Nov-2026-to-Mar-2027.pdf');
    });
    test('drops characters that are not safe in file names', () => {
        expect(receiptFileName({ ...form, tenantName: 'M/s. José & Co.' })).toBe('Rent-Receipt-M-s-Jose-Co-Nov-2026.pdf');
    });
});
