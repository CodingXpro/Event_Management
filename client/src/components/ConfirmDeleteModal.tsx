import { AlertTriangle, X } from "lucide-react";
import type { EventItem } from "../types";

export default function ConfirmDeleteModal({
  event,
  mode,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  event: EventItem;
  mode: "soft" | "permanent";
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const permanent = mode === "permanent";

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(mouseEvent) => {
        if (!busy && mouseEvent.target === mouseEvent.currentTarget) onCancel();
      }}
    >
      <div
        className="confirm-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-modal-title"
        aria-describedby="delete-modal-description"
      >
        <div className="confirm-icon">
          <AlertTriangle size={22} />
        </div>
        <button
          type="button"
          className="icon-button confirm-close"
          onClick={onCancel}
          disabled={busy}
          aria-label="Close confirmation"
        >
          <X size={18} />
        </button>
        <h2 id="delete-modal-title">
          {permanent ? "Delete permanently?" : "Move event to trash?"}
        </h2>
        <p id="delete-modal-description">
          <b>{event.title}</b>
          {permanent
            ? " and its photos will be permanently removed. This action cannot be undone."
            : " will be moved to trash. You can restore it later."}
        </p>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="secondary"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className={permanent ? "danger-button" : "primary"}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy
              ? "Deleting…"
              : permanent
                ? "Delete permanently"
                : "Move to trash"}
          </button>
        </div>
      </div>
    </div>
  );
}
