import "./ConfirmModal.css";

function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  loading = false,
  error = "",
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card small confirm-modal-card">
        <div className="confirm-icon-circle" aria-hidden="true">
          🗑️
        </div>
        <h2>{title}</h2>
        <p className="confirm-message">{message}</p>

        {error && (
          <div className="auth-error-box confirm-error" role="alert">
            {error}
          </div>
        )}

        <div className="confirm-actions">
          <button
            type="button"
            className="ppdk-secondary-btn"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="ppdk-confirm-delete-btn"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Deleting..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmModal;
