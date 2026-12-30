import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { api, apiErrorMessage } from "../api";
import type { Category } from "../types";

function flattenCategories(
  categories: Category[],
  depth = 0,
): { id: string; label: string }[] {
  return categories.flatMap((category) => [
    { id: category.id, label: `${"— ".repeat(depth)}${category.name}` },
    ...flattenCategories(category.children ?? [], depth + 1),
  ]);
}

export default function EventModal({
  categories,
  onClose,
  onCreated,
  onError,
}: {
  categories: Category[];
  onClose: () => void;
  onCreated: () => void;
  onError: (message: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [publishAt, setPublishAt] = useState("");
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  const [photos, setPhotos] = useState("");
  const [busy, setBusy] = useState(false);
  const categoryOptions = flattenCategories(categories);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const date = new Date(publishAt);
      if (Number.isNaN(date.getTime())) {
        throw new Error("Please enter a valid publish date and time");
      }
      const photoList = photos
        .split("\n")
        .map((url) => url.trim())
        .filter(Boolean)
        .map((url) => ({ url }));
      if (photoList.length > 10) {
        throw new Error("Add no more than 10 photo URLs");
      }
      await api.post("/events", {
        title,
        description,
        categoryId,
        publishAt: date.toISOString(),
        timezone,
        photos: photoList,
      });
      onCreated();
    } catch (error) {
      onError(apiErrorMessage(error, "Could not create event"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-modal-title"
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">NEW LISTING</p>
            <h2 id="event-modal-title">Create event</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close event form"
          >
            <X />
          </button>
        </div>
        <form onSubmit={submit} className="modal-form">
          <label>
            Event title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              minLength={3}
              maxLength={160}
              required
              placeholder="Enter event title"
            />
          </label>
          <label>
            Description
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              minLength={10}
              maxLength={10000}
              required
              rows={4}
              placeholder="Describe your event…"
            />
          </label>
          <div className="form-row">
            <label>
              Category
              <select
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                required
              >
                <option value="">Select category</option>
                {categoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Publish date &amp; time
              <input
                type="datetime-local"
                value={publishAt}
                onChange={(event) => setPublishAt(event.target.value)}
                required
              />
            </label>
          </div>
          <label>
            Timezone (IANA)
            <input
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              required
              placeholder="Asia/Kolkata"
            />
            <span className="field-hint">
              Detected from your browser. Stored timestamps are converted to
              UTC.
            </span>
          </label>
          <label>
            Photo URLs <span className="optional">(one per line, up to 10)</span>
            <textarea
              value={photos}
              onChange={(event) => setPhotos(event.target.value)}
              rows={3}
              placeholder="https://example.com/event-photo.jpg"
            />
          </label>
          <div className="modal-actions">
            <button type="button" className="secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="primary" disabled={busy}>
              {busy ? "Saving…" : "Create event"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
