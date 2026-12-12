import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from '../config/axios';
import { startSubscription } from './SubscriptionModal';
import '../styles/pages/payments.css';

// Runs the same verify call as before and returns its state:
// 'verifying' | 'success' | 'failed' | 'pending' | 'error' | 'missing'
function useVerify() {
    const [status, setStatus] = useState('verifying');

    const verify = useCallback(async () => {
        const stripeId = localStorage.getItem('stripeId');
        if (!stripeId) {
            setStatus('missing');
            return;
        }
        setStatus('verifying');
        try {
            const response = await axios.put(`/api/payment/verify/${stripeId}`, {}, { headers: { Authorization: localStorage.getItem('token') } });
            const s = response.data && response.data.paymentStatus;
            setStatus(s === 'success' || s === 'failed' ? s : 'pending');
        } catch {
            setStatus('error');
        }
    }, []);

    useEffect(() => {
        verify();
    }, [verify]);

    return [status, verify];
}

function Shell({ tone, icon, title, children, actions }) {
    return (
        <div className="page-payment ga-container ga-page">
            <div className="ga-card pay-card" role="status" aria-live="polite">
                <span className={`pay-icon pay-icon--${tone}`} aria-hidden="true">
                    {icon === 'spinner' ? <span className="spinner-border" /> : <i className={icon} />}
                </span>
                <h1 className="pay-title">{title}</h1>
                <div className="pay-text">{children}</div>
                {actions && <div className="pay-actions">{actions}</div>}
            </div>
        </div>
    );
}

function TryAgainButton({ className = 'btn btn-primary' }) {
    const [busy, setBusy] = useState(false);
    const retry = async () => {
        setBusy(true);
        try {
            await startSubscription();
        } catch {
            toast.error("Couldn't start the payment. Please try again.");
            setBusy(false);
        }
    };
    return (
        <button type="button" className={className} onClick={retry} disabled={busy}>
            {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
            Try again
        </button>
    );
}

const ACTIVE = (
    <Shell
        tone="success"
        icon="fa-solid fa-check"
        title="Subscription active"
        actions={
            <>
                <Link to="/auctions" className="btn btn-primary">Browse live auctions</Link>
                <Link to="/profile" className="btn btn-outline-primary">Go to profile</Link>
            </>
        }
    >
        <p>Payment received. You can now bid on auctions and view seller details.</p>
    </Shell>
);

export default function PaymentResult({ outcome }) {
    const [status, verify] = useVerify();

    if (status === 'verifying') {
        return (
            <Shell tone="neutral" icon="spinner" title="Confirming your payment…">
                <p>This only takes a moment. Please don't close this page.</p>
            </Shell>
        );
    }

    if (status === 'success') return ACTIVE;

    if (status === 'missing') {
        return (
            <Shell
                tone="neutral"
                icon="fa-solid fa-receipt"
                title="No payment to confirm"
                actions={<Link to="/profile" className="btn btn-primary">Check subscription status</Link>}
            >
                <p>We couldn't find a recent checkout in this browser. Your profile shows your current subscription status.</p>
            </Shell>
        );
    }

    if (outcome === 'failed' || status === 'failed') {
        return (
            <Shell
                tone="danger"
                icon="fa-solid fa-xmark"
                title="Payment not completed"
                actions={
                    <>
                        <TryAgainButton />
                        <Link to="/auctions" className="btn btn-outline-primary">Back to auctions</Link>
                    </>
                }
            >
                <p>The checkout was cancelled or didn't go through, so you haven't been charged.</p>
            </Shell>
        );
    }

    // Success page, but the server hasn't confirmed it (network error or still pending).
    return (
        <Shell
            tone="warning"
            icon="fa-solid fa-hourglass-half"
            title="We couldn't confirm your payment yet"
            actions={
                <>
                    <button type="button" className="btn btn-primary" onClick={verify}>
                        Retry
                    </button>
                    <Link to="/profile" className="btn btn-outline-primary">Go to profile</Link>
                </>
            }
        >
            <p>
                {status === 'error'
                    ? "We couldn't reach the server to check your payment."
                    : 'Your payment is still being processed.'}{' '}
                Try again in a moment. Your profile also shows your subscription status.
            </p>
        </Shell>
    );
}
