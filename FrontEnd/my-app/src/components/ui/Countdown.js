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

// "2d 04h 10m 05s" until `to`. Shows `doneLabel` once it has passed.
export default function Countdown({ to, prefix, doneLabel = 'Ended', size = 'sm', className = '' }) {
    const now = useNow();
    const t = timeParts(to, now);
    if (!t) return <span className={`ga-countdown ga-countdown--done ${className}`}>{doneLabel}</span>;
    if (size === 'lg') {
        return (
            <div className={`ga-countdown-lg ${className}`} aria-live="off">
                {prefix && <div className="ga-countdown-lg__label">{prefix}</div>}
                <div className="ga-countdown-lg__units">
                    {[
                        ['days', t.days],
                        ['hrs', t.hours],
                        ['min', t.minutes],
                        ['sec', t.seconds],
                    ].map(([u, v]) => (
                        <div key={u} className="ga-countdown-lg__unit">
                            <span className="ga-countdown-lg__value">{u === 'days' ? v : pad(v)}</span>
                            <span className="ga-countdown-lg__name">{u}</span>
                        </div>
                    ))}
                </div>
            </div>
        );
    }
    return (
        <span className={`ga-countdown ${className}`} aria-live="off">
            <i className="fa-regular fa-clock" aria-hidden="true" />
            {prefix && <span className="ga-countdown__prefix">{prefix}</span>}
            <span className="ga-countdown__value">
                {t.days > 0 && `${t.days}d `}
                {pad(t.hours)}h {pad(t.minutes)}m {pad(t.seconds)}s
            </span>
        </span>
    );
}
