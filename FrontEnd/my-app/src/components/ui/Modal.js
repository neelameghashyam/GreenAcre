import BsModal from 'react-bootstrap/Modal';
import Button from './Button';

// react-bootstrap Modal, re-exported so pages import modals from one place.
export default BsModal;

// "Are you sure?" dialog for destructive actions.
export function ConfirmModal({
    show,
    title = 'Are you sure?',
    children,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    variant = 'danger',
    busy = false,
    onConfirm,
    onCancel,
}) {
    return (
        <BsModal show={show} onHide={busy ? () => {} : onCancel} centered>
            <BsModal.Header closeButton={!busy}>
                <BsModal.Title as="h2" className="h5 mb-0">
                    {title}
                </BsModal.Title>
            </BsModal.Header>
            {children && <BsModal.Body>{children}</BsModal.Body>}
            <BsModal.Footer>
                <Button variant="secondary" onClick={onCancel} disabled={busy}>
                    {cancelLabel}
                </Button>
                <Button variant={variant} onClick={onConfirm} loading={busy}>
                    {confirmLabel}
                </Button>
            </BsModal.Footer>
        </BsModal>
    );
}
