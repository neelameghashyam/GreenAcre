import { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import AuthContext from '../context/AuthContext';
import axios from '../config/axios';
import SubscriptionModal from '../components/SubscriptionModal';
import { ROLE_LABELS } from '../utils/labels';
import { formatDate, formatNumber } from '../utils/format';
import { Avatar, Skeleton, StatusBadge } from '../components/ui';
import '../styles/pages/account.css';

const auth = () => ({ headers: { Authorization: localStorage.getItem('token') } });

export default function Account() {
    const { state } = useContext(AuthContext);
    const [user, setUser] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({ name: '', phone: '' });
    const [formErrors, setFormErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [activity, setActivity] = useState(null); // { properties, auctions } (null entries if a call failed)
    const [payment, setPayment] = useState(undefined); // undefined = loading, null = failed
    const [showModal, setShowModal] = useState(false);

    useEffect(() => {
        const fetchUser = async () => {
            try {
                const response = await axios.get(`/api/user/${state.user._id}`, auth());
                setUser(response.data);
                setFormData({ name: response.data.name ?? '', phone: response.data.phone ?? '' });
            } catch (err) {
                console.error('Error fetching user data:', err);
                setLoadError(true);
            }
        };
        if (state.user && state.user._id) {
            fetchUser();
        }
    }, [state.user]);

    // Activity counts and subscription status, all from existing endpoints, in parallel.
    useEffect(() => {
        if (!state.user) return;
        Promise.allSettled([axios.get('/api/property/my-properties', auth()), axios.get('/api/auction/my-auctions', auth())]).then(([p, a]) => {
            setActivity({
                properties: p.status === 'fulfilled' && Array.isArray(p.value.data) ? p.value.data : null,
                auctions: a.status === 'fulfilled' && Array.isArray(a.value.data) ? a.value.data : null,
            });
        });
        axios
            .get('/api/payment/my-status', auth())
            .then((res) => setPayment(res.data || {}))
            .catch(() => setPayment(null));
    }, [state.user]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        setFormErrors((er) => ({ ...er, [e.target.name]: undefined }));
    };

    const validate = () => {
        const er = {};
        if (!formData.name || !String(formData.name).trim()) er.name = 'Name is required';
        if (!formData.phone || !String(formData.phone).trim()) er.phone = 'Phone is required';
        else if (!/^\d{10}$/.test(String(formData.phone).trim())) er.phone = 'Enter a 10-digit phone number';
        setFormErrors(er);
        return Object.keys(er).length === 0;
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        if (!validate()) return;
        setSaving(true);
        try {
            const response = await axios.put('/api/user/edit', formData, auth());
            setUser(response.data);
            setIsEditing(false);
            toast.success('Profile updated');
        } catch (err) {
            console.error('Error updating user data:', err);
            const data = err.response?.data;
            toast.error(data?.errors?.[0]?.msg || data?.error || "Couldn't update your profile");
        } finally {
            setSaving(false);
        }
    };

    const cancelEdit = () => {
        setIsEditing(false);
        setFormErrors({});
        if (user) setFormData({ name: user.name ?? '', phone: user.phone ?? '' });
    };

    const role = user?.role || state.user?.role;
    const isStaff = role === 'admin' || role === 'moderator';
    const subscribed = payment?.paymentStatus === 'success';
    const countOf = (list) => (Array.isArray(list) ? formatNumber(list.length) : '—');
    const liveProps = activity?.properties ? activity.properties.filter((p) => p.approved).length : 0;

    return (
        <div className="page-account ga-container ga-page">
            <header className="acc-hero">
                <div className="acc-hero__banner" aria-hidden="true" />
                <div className="acc-hero__body">
                    <Avatar name={user?.name || state.user?.name || ''} size={96} className="acc-hero__avatar" />
                    <div className="acc-hero__text">
                        <h1 className="acc-hero__name">{user ? user.name : <Skeleton width="220px" height="2rem" />}</h1>
                        <div className="acc-hero__meta">
                            {role && <StatusBadge status={role} />}
                            {user?.email && <span>{user.email}</span>}
                            {user?.createdAt && <span>Member since {formatDate(user.createdAt)}</span>}
                        </div>
                    </div>
                </div>
            </header>

            {loadError && (
                <div className="alert alert-danger" role="alert">
                    We couldn't load your profile. Please refresh the page.
                </div>
            )}

            <div className="acc-layout">
                <div className="acc-main">
                    <section className="ga-card acc-card" aria-labelledby="acc-profile-title">
                        <div className="acc-card__head">
                            <h2 id="acc-profile-title" className="acc-card__title">
                                Profile details
                            </h2>
                            {!isEditing && user && (
                                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setIsEditing(true)}>
                                    <i className="fa-solid fa-pen me-1" aria-hidden="true" />
                                    Edit
                                </button>
                            )}
                        </div>

                        {isEditing ? (
                            <form onSubmit={handleEditSubmit} noValidate>
                                <div className="row g-3">
                                    <div className="col-sm-6">
                                        <label htmlFor="name" className="form-label">
                                            Full name
                                        </label>
                                        <input
                                            type="text"
                                            id="name"
                                            name="name"
                                            autoComplete="name"
                                            className={`form-control ${formErrors.name ? 'is-invalid' : ''}`}
                                            value={formData.name}
                                            onChange={handleChange}
                                            required
                                        />
                                        {formErrors.name && <div className="invalid-feedback">{formErrors.name}</div>}
                                    </div>
                                    <div className="col-sm-6">
                                        <label htmlFor="phone" className="form-label">
                                            Phone
                                        </label>
                                        <div className="input-group has-validation">
                                            <span className="input-group-text">+91</span>
                                            <input
                                                type="tel"
                                                id="phone"
                                                name="phone"
                                                inputMode="numeric"
                                                autoComplete="tel-national"
                                                className={`form-control ${formErrors.phone ? 'is-invalid' : ''}`}
                                                value={formData.phone}
                                                onChange={handleChange}
                                                required
                                            />
                                            {formErrors.phone && <div className="invalid-feedback">{formErrors.phone}</div>}
                                        </div>
                                    </div>
                                    <div className="col-12">
                                        <label htmlFor="acc-email" className="form-label">
                                            Email
                                        </label>
                                        <input type="email" id="acc-email" className="form-control" value={user?.email || ''} readOnly disabled aria-describedby="acc-email-hint" />
                                        <small id="acc-email-hint" className="text-muted">
                                            Your email is your login and can't be changed here.
                                        </small>
                                    </div>
                                </div>
                                <div className="acc-card__actions">
                                    <button type="button" className="btn btn-secondary" onClick={cancelEdit} disabled={saving}>
                                        Cancel
                                    </button>
                                    <button type="submit" className="btn btn-primary" disabled={saving}>
                                        {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                                        Save
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <dl className="acc-details">
                                <div>
                                    <dt>Full name</dt>
                                    <dd>{user ? user.name : <Skeleton width="60%" />}</dd>
                                </div>
                                <div>
                                    <dt>Phone</dt>
                                    <dd>{user ? (user.phone ? `+91-${user.phone}` : '—') : <Skeleton width="50%" />}</dd>
                                </div>
                                <div>
                                    <dt>Email</dt>
                                    <dd>{user ? user.email : <Skeleton width="70%" />}</dd>
                                </div>
                                <div>
                                    <dt>Account type</dt>
                                    <dd>{role ? ROLE_LABELS[role] || role : <Skeleton width="40%" />}</dd>
                                </div>
                            </dl>
                        )}
                    </section>

                    <section className="ga-card acc-card" aria-labelledby="acc-security-title">
                        <h2 id="acc-security-title" className="acc-card__title">
                            Security
                        </h2>
                        <div className="acc-security">
                            <span className="acc-security__icon" aria-hidden="true">
                                <i className="fa-solid fa-key" />
                            </span>
                            <div className="acc-security__text">
                                <strong>Password</strong>
                                <span>Change it regularly and don't reuse passwords from other sites.</span>
                            </div>
                            <div className="acc-security__actions">
                                <Link to="/reset-password" className="btn btn-outline-primary btn-sm">
                                    Change password
                                </Link>
                                <Link to="/forgot-password" className="btn btn-link btn-sm">
                                    Forgot password?
                                </Link>
                            </div>
                        </div>
                    </section>
                </div>

                <aside className="acc-aside">
                    <section className="ga-card acc-card" aria-labelledby="acc-activity-title">
                        <h2 id="acc-activity-title" className="acc-card__title">
                            Your activity
                        </h2>
                        <div className="acc-activity">
                            <Link to="/my-properties" className="acc-activity__item">
                                <span className="acc-activity__icon" aria-hidden="true">
                                    <i className="fa-solid fa-seedling" />
                                </span>
                                <span className="acc-activity__text">
                                    <span className="acc-activity__label">My properties</span>
                                    <span className="acc-activity__value">{activity ? countOf(activity.properties) : '…'}</span>
                                    {activity?.properties && activity.properties.length > 0 && <span className="acc-activity__hint">{liveProps} live</span>}
                                </span>
                                <i className="fa-solid fa-chevron-right acc-activity__go" aria-hidden="true" />
                            </Link>
                            <Link to="/my-auctions" className="acc-activity__item">
                                <span className="acc-activity__icon" aria-hidden="true">
                                    <i className="fa-solid fa-gavel" />
                                </span>
                                <span className="acc-activity__text">
                                    <span className="acc-activity__label">My auctions</span>
                                    <span className="acc-activity__value">{activity ? countOf(activity.auctions) : '…'}</span>
                                </span>
                                <i className="fa-solid fa-chevron-right acc-activity__go" aria-hidden="true" />
                            </Link>
                        </div>
                    </section>

                    {!isStaff && (
                        <section className="ga-card acc-card" aria-labelledby="acc-sub-title">
                            <h2 id="acc-sub-title" className="acc-card__title">
                                Auction subscription
                            </h2>
                            {payment === undefined ? (
                                <Skeleton height="1.2rem" width="60%" />
                            ) : subscribed ? (
                                <p className="acc-sub acc-sub--on">
                                    <i className="fa-solid fa-circle-check" aria-hidden="true" />
                                    <span>
                                        <strong>Active</strong>
                                        {payment.createdAt && <span className="d-block small text-muted">Since {formatDate(payment.createdAt)}</span>}
                                    </span>
                                </p>
                            ) : (
                                <>
                                    <p className="acc-sub">
                                        <i className="fa-regular fa-circle" aria-hidden="true" />
                                        <span>
                                            <strong>Not subscribed</strong>
                                            <span className="d-block small text-muted">Subscribe once to bid on auctions and see sellers' details.</span>
                                        </span>
                                    </p>
                                    <button type="button" className="btn btn-gold w-100" onClick={() => setShowModal(true)}>
                                        Subscribe
                                    </button>
                                </>
                            )}
                        </section>
                    )}

                    <section className="ga-card acc-card" aria-labelledby="acc-quick-title">
                        <h2 id="acc-quick-title" className="acc-card__title">
                            Quick actions
                        </h2>
                        <div className="d-grid gap-2">
                            <Link to="/property" className="btn btn-primary">
                                <i className="fa-solid fa-plus me-2" aria-hidden="true" />
                                Post a property
                            </Link>
                            <Link to="/auction" className="btn btn-outline-primary">
                                <i className="fa-solid fa-gavel me-2" aria-hidden="true" />
                                Create an auction
                            </Link>
                        </div>
                    </section>
                </aside>
            </div>

            <SubscriptionModal show={showModal} onHide={() => setShowModal(false)} />
        </div>
    );
}
