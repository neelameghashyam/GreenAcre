import { useEffect, useState } from 'react';
import { timeParts } from '../../utils/format';

// One shared 1-second ticker for every countdown on the page.
const listeners = new Set();
let timer = null;
const subscribe = (fn) => {
    listeners.add(fn);
    if (!timer) timer = setInterval(() => listeners.forEach((l) => l(Date.now())), 1000);
    return () => {
        listeners.delete(fn);
        if (!listeners.size) {
            clearInterval(timer);
            timer = null;
        }
    };
};

// Current time, updated every second while mounted.
export function useNow(enabled = true) {
    const [now, setNow] = useState(Date.now());
    useEffect(() => (enabled ? subscribe(setNow) : undefined), [enabled]);
    return now;
}

const pad = (n) => String(n).padStart(2, '0');
const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;

// Time left until `to`: "2 days 4 hrs", and a running "04h 05m 06s" only on the last day.
// size="lg" puts the prefix above a larger value. Shows `doneLabel` once the time has passed.
export default function Countdown({ to, prefix, doneLabel = 'Ended', size = 'sm', className = '' }) {
    const now = useNow();
    const t = timeParts(to, now);
    if (!t) return <span className={`ga-countdown ga-countdown--done ${className}`}>{doneLabel}</span>;
    const left = t.days > 0 ? `${plural(t.days, 'day')} ${plural(t.hours, 'hr')}` : `${pad(t.hours)}h ${pad(t.minutes)}m ${pad(t.seconds)}s`;
    return (
        <span className={`ga-countdown${size === 'lg' ? ' ga-countdown--lg' : ''} ${className}`} aria-live="off">
            {prefix && <span className="ga-countdown__prefix">{prefix}</span>}
            <span className="ga-countdown__value">{left}</span>
        </span>
    );
}
