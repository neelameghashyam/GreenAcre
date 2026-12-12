import StatusPage from '../components/StatusPage';

export default function Forbidden() {
    return (
        <StatusPage
            code="403"
            title="You don't have access"
            text="This page is only available to accounts with a different role."
        />
    );
}
