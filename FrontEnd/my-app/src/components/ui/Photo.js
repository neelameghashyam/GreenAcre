import { useState } from 'react';
import fileUrl from '../../utils/fileUrl';

// A listing or article image. Shows `fallback` (or a plain icon block) when there is
// no image or it can't be loaded.
export default function Photo({ src, alt = '', className = '', icon = 'fa-regular fa-image', fallback, loading = 'lazy', onError }) {
    const [failedSrc, setFailedSrc] = useState('');

    if (!src || failedSrc === src) {
        if (fallback !== undefined) return fallback;
        return (
            <span className={`ga-media-placeholder ${className}`} aria-hidden="true">
                <i className={icon} />
            </span>
        );
    }
    return (
        <img
            src={fileUrl(src)}
            alt={alt}
            className={className || undefined}
            loading={loading}
            onError={() => {
                setFailedSrc(src);
                onError?.();
            }}
        />
    );
}
