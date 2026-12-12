import { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import '../styles/pages/static.css';

// Shared layout for 403 / 404 pages.
export default function StatusPage({ code, title, text, icon }) {
    const { state } = useContext(AuthContext);
    const navigate = useNavigate();
    const loggedIn = !!(state && state.user);
    return (
        <div className="page-status ga-container ga-page">
            <div className="st-status">
                <span className="st-status__icon" aria-hidden="true">
                    <i className={icon} />
                </span>
                <p className="st-status__code" aria-hidden="true">{code}</p>
                <h1 className="st-status__title">{title}</h1>
                <p className="st-status__text">{text}</p>
                <div className="st-status__actions">
                    <Link to="/" className="btn btn-primary">Back to Home</Link>
                    {loggedIn ? (
                        <button type="button" className="btn btn-outline-primary" onClick={() => navigate(-1)}>
                            Go back
                        </button>
                    ) : (
                        <Link to="/login" className="btn btn-outline-primary">Log in</Link>
                    )}
                </div>
            </div>
        </div>
    );
}
