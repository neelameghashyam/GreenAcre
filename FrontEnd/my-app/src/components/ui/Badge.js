// Small status label. Tones: neutral, success, warning, danger, gold, info, forest.
export default function Badge({ tone = 'neutral', icon, children, className = '' }) {
    return (
        <span className={`ga-badge ga-badge--${tone} ${className}`}>
            {icon && <i className={icon} aria-hidden="true" />}
            {children}
        </span>
    );
}

const STATUS = {
    approved: { tone: 'success', label: 'Approved' },
    pending: { tone: 'warning', label: 'Pending review' },
    live: { tone: 'success', label: 'Live', icon: 'fa-solid fa-circle ga-badge__dot' },
    upcoming: { tone: 'info', label: 'Upcoming' },
    ended: { tone: 'neutral', label: 'Ended' },
    finalized: { tone: 'gold', label: 'Result declared' },
    sale: { tone: 'forest', label: 'For Sale' },
    rent: { tone: 'info', label: 'For Rent' },
    lease: { tone: 'gold', label: 'For Lease' },
    admin: { tone: 'danger', label: 'Admin' },
    moderator: { tone: 'gold', label: 'Moderator' },
    user: { tone: 'success', label: 'User' },
};

// Maps a domain value (approval, auction status, purpose, role) to a badge.
export function StatusBadge({ status, label, className }) {
    const s = STATUS[status] || { tone: 'neutral', label: status };
    return (
        <Badge tone={s.tone} icon={s.icon} className={className}>
            {label || s.label}
        </Badge>
    );
}
