import { useState } from 'react';
import Modal from 'react-bootstrap/Modal';
import axios from '../config/axios';
import { toast } from 'react-toastify';
import subscriptionVideo from '../bgImgs/subscription.mp4';

// Starts Stripe checkout. Price and user are decided by the server.
export async function startSubscription() {
    const response = await axios.post('/api/payment/create');
    localStorage.setItem('stripeId', response.data.id);
    window.location = response.data.url;
}

const BENEFITS = ['Place bids on every live auction', "See sellers' contact details", 'One-time payment, no renewals'];

// Explains the auction subscription and sends the user to checkout.
export default function SubscriptionModal({ show, onHide }) {
    const [busy, setBusy] = useState(false);

    const subscribe = async () => {
        setBusy(true);
        try {
            await startSubscription();
        } catch (err) {
            console.error(err);
            toast.error("Couldn't start the payment. Please try again.");
            setBusy(false);
        }
    };

    return (
        <Modal show={show} onHide={busy ? () => {} : onHide} centered contentClassName="ga-sub-modal" aria-labelledby="ga-sub-title">
            <Modal.Header closeButton={!busy} closeVariant="white" className="border-0 pb-0" />
            <Modal.Body className="pt-0">
                <video className="ga-sub-modal__video" autoPlay muted loop playsInline aria-hidden="true">
                    <source src={subscriptionVideo} type="video/mp4" />
                </video>
                <h2 id="ga-sub-title" className="ga-sub-modal__title">
                    Subscribe to bid
                </h2>
                <p className="ga-sub-modal__text">A GreenAcre auction subscription unlocks bidding and seller details.</p>
                <ul className="ga-sub-modal__list">
                    {BENEFITS.map((b) => (
                        <li key={b}>
                            <i className="fa-solid fa-circle-check" aria-hidden="true" />
                            {b}
                        </li>
                    ))}
                </ul>
                <div className="ga-sub-modal__actions">
                    <button type="button" className="btn btn-gold btn-lg" onClick={subscribe} disabled={busy}>
                        {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                        Subscribe now
                    </button>
                    <button type="button" className="btn btn-link ga-sub-modal__later" onClick={onHide} disabled={busy}>
                        Maybe later
                    </button>
                </div>
                <p className="ga-sub-modal__note">
                    <i className="fa-solid fa-lock me-1" aria-hidden="true" />
                    Secure payment by Stripe
                </p>
            </Modal.Body>
        </Modal>
    );
}
