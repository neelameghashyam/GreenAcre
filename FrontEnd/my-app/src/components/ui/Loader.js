// Spinner and skeleton placeholders.
export default function Loader({ label = 'Loading…', className = '' }) {
    return (
        <div className={`ga-loader ${className}`} role="status">
            <span className="spinner-border" aria-hidden="true" />
            <span className="ga-loader__label">{label}</span>
        </div>
    );
}

export function Skeleton({ width = '100%', height = '1rem', radius, className = '' }) {
    return <span className={`ga-skeleton d-block ${className}`} style={{ width, height, borderRadius: radius }} aria-hidden="true" />;
}

// A grid of card-shaped skeletons for listing pages.
export function CardGridSkeleton({ count = 6, className = 'ga-grid' }) {
    return (
        <div className={className} aria-busy="true" aria-label="Loading">
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="ga-card ga-card--skeleton">
                    <Skeleton height="190px" radius="0" />
                    <div className="p-3">
                        <Skeleton width="40%" height="0.8rem" className="mb-2" />
                        <Skeleton width="80%" height="1.1rem" className="mb-3" />
                        <Skeleton width="60%" height="0.8rem" />
                    </div>
                </div>
            ))}
        </div>
    );
}
