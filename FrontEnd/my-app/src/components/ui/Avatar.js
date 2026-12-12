import { initials } from '../../utils/format';

// Initials avatar (users have no photo field). Colour is stable per name.
const COLORS = ['#214E34', '#367A4C', '#2F6690', '#8A5A19', '#5B4B8A', '#1F6F6B', '#7A3E48'];
const colorFor = (name = '') => COLORS[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];

export default function Avatar({ name = '', size = 40, className = '' }) {
    return (
        <span
            className={`ga-avatar ${className}`}
            style={{ width: size, height: size, fontSize: Math.round(size * 0.4), background: colorFor(name) }}
            aria-hidden="true"
        >
            {initials(name)}
        </span>
    );
}
