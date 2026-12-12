// Rent receipt: form checks and the formatted values shared by the preview and the PDF.

export const PAYMENT_MODES = [
    { value: 'bank', label: 'Bank transfer', phrase: 'by bank transfer' },
    { value: 'upi', label: 'UPI', phrase: 'by UPI' },
    { value: 'cash', label: 'Cash', phrase: 'in cash' },
    { value: 'cheque', label: 'Cheque', phrase: 'by cheque' },
];

// Longest values that still keep the receipt on one page.
export const LIMITS = { name: 80, address: 250 };

const MAX_PAISE = 999999999 * 100; // ₹99,99,99,999
const STAMP_ABOVE_PAISE = 5000 * 100; // cash receipts above ₹5,000 need a revenue stamp

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

// "1,25,000.50" → 12500050 paise. null when it is not a usable amount.
export const toPaise = (value) => {
    const text = String(value ?? '').replace(/[₹,\s]/g, '');
    const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(text);
    return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null;
};

export const formatAmount = (paise) => {
    const digits = paise % 100 ? 2 : 0;
    return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
};

const below100 = (n) => (n < 20 ? ONES[n] : [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join('-'));

const inWords = (n) =>
    [
        [Math.floor(n / 1e7), ' Crore'],
        [Math.floor(n / 1e5) % 100, ' Lakh'],
        [Math.floor(n / 1000) % 100, ' Thousand'],
        [Math.floor(n / 100) % 10, ' Hundred'],
        [n % 100, ''],
    ]
        .filter(([count]) => count)
        .map(([count, unit]) => below100(count) + unit)
        .join(' ');

// 12500050 → "Rupees One Lakh Twenty-Five Thousand and Fifty Paise Only"
export const amountInWords = (paise) => {
    const rupees = Math.floor(paise / 100);
    const rest = paise % 100;
    const parts = [rupees && `${rupees === 1 ? 'Rupee' : 'Rupees'} ${inWords(rupees)}`, rest && `${below100(rest)} Paise`];
    return `${parts.filter(Boolean).join(' and ')} Only`;
};

// Date inputs give "2026-11-01". Read it as plain numbers so the time zone can't move the day.
const dateParts = (value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    return match && MONTHS[match[2] - 1] ? { day: Number(match[3]), month: MONTHS[match[2] - 1], year: match[1] } : null;
};

export const formatReceiptDate = (value) => {
    const d = dateParts(value);
    return d ? `${d.day} ${d.month} ${d.year}` : '';
};

const oneLine = (value) => value.trim().replace(/\s+/g, ' ');

// Address lines become "line one, line two".
const address = (value) =>
    value
        .split(/\r?\n/)
        .map((line) => oneLine(line).replace(/,$/, ''))
        .filter(Boolean)
        .join(', ');

// The PDF font covers Latin letters and the usual punctuation, not Telugu, Hindi or emoji.
const UNPRINTABLE = /[^\s -~ -ň‐-…₹]/;

const PAN = /^[A-Z]{5}\d{4}[A-Z]$/;

const REQUIRED_TEXT = [
    ['ownerName', "Enter the owner's name"],
    ['ownerAddress', "Enter the owner's address"],
    ['tenantName', "Enter the tenant's name"],
    ['rentedAddress', 'Enter the address of the rented property'],
];

// { fieldName: message } for every field that stops the download.
export const receiptErrors = (form) => {
    const errors = {};
    REQUIRED_TEXT.forEach(([name, message]) => {
        if (!form[name].trim()) errors[name] = message;
        else if (UNPRINTABLE.test(form[name])) errors[name] = 'Please use English letters';
    });

    if (form.ownerPan.trim() && !PAN.test(form.ownerPan.trim().toUpperCase())) errors.ownerPan = 'A PAN looks like ABCDE1234F';

    const paise = toPaise(form.rentAmount);
    if (!form.rentAmount.trim()) errors.rentAmount = 'Enter the rent amount';
    else if (paise === null) errors.rentAmount = 'Use numbers only, with up to 2 decimals';
    else if (paise === 0) errors.rentAmount = 'The amount must be more than 0';
    else if (paise > MAX_PAISE) errors.rentAmount = `The amount can be up to ${formatAmount(MAX_PAISE)}`;

    if (!PAYMENT_MODES.some((m) => m.value === form.paymentMode)) errors.paymentMode = 'Choose how the rent was paid';

    if (!dateParts(form.startDate)) errors.startDate = 'Enter the start date';
    if (!dateParts(form.endDate)) errors.endDate = 'Enter the end date';
    else if (!errors.startDate && form.endDate < form.startDate) errors.endDate = 'End date must be on or after the start date';

    return errors;
};

// Everything the receipt shows, ready to print. Values not filled in yet are ''.
export const buildReceipt = (form) => {
    const paise = toPaise(form.rentAmount);
    const valid = paise > 0 && paise <= MAX_PAISE;
    const start = formatReceiptDate(form.startDate);
    const end = formatReceiptDate(form.endDate);
    return {
        ownerName: oneLine(form.ownerName),
        ownerPan: form.ownerPan.trim().toUpperCase(),
        ownerAddress: address(form.ownerAddress),
        tenantName: oneLine(form.tenantName),
        rentedAddress: address(form.rentedAddress),
        amount: valid ? formatAmount(paise) : '',
        amountWords: valid ? amountInWords(paise) : '',
        paidBy: PAYMENT_MODES.find((m) => m.value === form.paymentMode)?.phrase || '',
        period: start && end ? `${start} – ${end}` : '',
        needsStamp: valid && form.paymentMode === 'cash' && paise > STAMP_ABOVE_PAISE,
    };
};

// "Rent-Receipt-Anita-Sharma-Nov-2026.pdf"
export const receiptFileName = (form) => {
    const name = form.tenantName
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^A-Za-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    const [from, to] = [form.startDate, form.endDate].map((v) => {
        const d = dateParts(v);
        return d ? `${d.month}-${d.year}` : '';
    });
    return `${['Rent-Receipt', name, from, to !== from && to && `to-${to}`].filter(Boolean).join('-')}.pdf`;
};
