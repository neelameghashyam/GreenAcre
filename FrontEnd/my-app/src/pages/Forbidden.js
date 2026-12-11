import { Link } from 'react-router-dom';

export default function Forbidden() {
    return (
        <div className="container text-center py-5">
            <h2 className="mb-3">You don't have access</h2>
            <p className="text-muted mb-4">This page is only available to accounts with a different role.</p>
            <Link to="/" className="btn btn-primary">Back to Home</Link>
        </div>
    );
}
