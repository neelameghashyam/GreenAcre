import mark from '../assets/art/logo-mark.svg';

// GreenAcre logo: square mark + live-text wordmark (crisp at any size).
// tone="light" for dark backgrounds.
export default function Logo({ tone = 'dark', size = 'md', className = '' }) {
    return (
        <span className={`ga-logo ga-logo--${tone} ga-logo--${size} ${className}`}>
            <img src={mark} alt="" className="ga-logo__mark" />
            <span className="ga-logo__word">
                Green<span>Acre</span>
            </span>
        </span>
    );
}
