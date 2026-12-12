// Formatting helpers shared by every page.

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const trim = (n) => (Math.round(n * 10) / 10).toString();

// ₹45,00,000 (Indian digit grouping). compact: ₹45 L, ₹1.2 Cr.
export const formatINR = (value, { compact = false } = {}) => {
    const n = Number(value);
    if (value === null || value === undefined || value === '' || Number.isNaN(n)) return '—';
    if (compact) {
        if (Math.abs(n) >= 1e7) return `₹${trim(n / 1e7)} Cr`;
        if (Math.abs(n) >= 1e5) return `₹${trim(n / 1e5)} L`;
        if (Math.abs(n) >= 1e3) return `₹${trim(n / 1e3)} K`;
    }
    return inr.format(n);
};

export const formatNumber = (value) =>
    value !== null && value !== '' && Number.isFinite(Number(value)) ? Number(value).toLocaleString('en-IN') : '—';

export const formatDate = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDateTime = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    return Number.isNaN(d.getTime())
        ? '—'
        : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};

export const formatArea = (area, unit) => {
    if (area === null || area === undefined || area === '') return '—';
    return `${formatNumber(area)} ${unit || ''}`.trim();
};

// Area in acres, for filtering/sorting listings that use different units.
const ACRES_PER_UNIT = { acres: 1, hectares: 2.47105, 'sq ft': 1 / 43560, 'sq meters': 1 / 4046.86 };
export const areaInAcres = (area, unit) => {
    const n = Number(area);
    if (!Number.isFinite(n)) return null;
    return n * (ACRES_PER_UNIT[unit] ?? 1);
};

// "₹3 L per acre" for land on sale; empty when it can't be worked out.
export const pricePerAcre = (post) => {
    const acres = areaInAcres(post?.area, post?.unitMeasurement);
    const price = Number(post?.price);
    if (post?.type !== 'sale' || !(acres > 0) || !(price > 0)) return '';
    return `${formatINR(price / acres, { compact: true })} per acre`;
};

// Properties have no title field: build one from the data.
export const propertyTitle = (post) => {
    if (!post) return '';
    const place = post.city || post.state;
    return place ? `${post.propertyType || 'Property'} in ${place}` : post.propertyType || 'Property';
};

export const propertyLocation = (post) => [post?.city, post?.state].filter(Boolean).join(', ');

// pending → not approved yet; upcoming → before start; live; ended; finalized → result stored.
export const auctionStatus = (auction, now = Date.now()) => {
    if (!auction) return 'ended';
    if (!auction.approved) return 'pending';
    if (auction.finalBid && auction.bidderName) return 'finalized';
    const start = new Date(auction.startDate).getTime();
    const end = new Date(auction.endDate).getTime();
    if (start && now < start) return 'upcoming';
    if (end && now >= end) return 'ended';
    return 'live';
};

// Time left until `target`: null once it has passed.
export const timeParts = (target, now = Date.now()) => {
    const diff = new Date(target).getTime() - now;
    if (!(diff > 0)) return null;
    return {
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff / 3600000) % 24),
        minutes: Math.floor((diff / 60000) % 60),
        seconds: Math.floor((diff / 1000) % 60),
    };
};

export const initials = (name = '') =>
    name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || '?';

export const readingTime = (text = '') => Math.max(1, Math.round(text.trim().split(/\s+/).length / 200));
