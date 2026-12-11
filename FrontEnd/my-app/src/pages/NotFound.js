import StatusPage from '../components/StatusPage';

export default function NotFound() {
    return (
        <StatusPage
            code="404"
            icon="fa-solid fa-signs-post"
            title="Page not found"
            text="The page you're looking for doesn't exist or has moved."
        />
    );
}
