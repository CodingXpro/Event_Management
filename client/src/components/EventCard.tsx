import {
  Clock3,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";
import type { EventItem } from "../types";

const userTimezone =
  Intl.DateTimeFormat().resolvedOptions().timeZone || "local time";

export default function EventCard({
  event,
  isTrash,
  onDelete,
  onRestore,
}: {
  event: EventItem;
  isTrash: boolean;
  onDelete: (event: EventItem, mode: "soft" | "permanent") => void;
  onRestore: (event: EventItem) => void;
}) {
  const status = isTrash
    ? "DELETED"
    : event.status === "PUBLISHED"
      ? "PUBLISHED"
      : "SCHEDULED";

  return (
    <article className="event-card">
      <div className="event-thumb">
        {event.media[0]?.url ? (
          <img
            src={event.media[0].url}
            alt={event.media[0].altText || `${event.title} photo`}
          />
        ) : (
          <ImageIcon size={24} />
        )}
      </div>
      <div className="event-info">
        <div className="event-meta">
          <span className={`status ${status.toLowerCase()}`}>{status}</span>
          <span>{event.category.name}</span>
        </div>
        <h3>{event.title}</h3>
        <p>{event.description}</p>
        <div className="event-details">
          <span>
            <Clock3 size={14} />
            {new Date(event.publishAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
            <span className="timezone-label">{userTimezone}</span>
          </span>
          <span>
            By {event.createdBy?.name || "Admin"}
            {event.createdBy?.username
              ? ` (@${event.createdBy.username})`
              : ""}
          </span>
          <span>{event.media.length} photos</span>
        </div>
        {event.media.length > 0 && (
          <div className="media-preview" aria-label="Event photos">
            {event.media.map((photo, index) => (
              <img
                key={photo.id}
                src={photo.url}
                alt={photo.altText || `${event.title} photo ${index + 1}`}
                title={photo.altText || `Photo ${index + 1}`}
                loading="lazy"
              />
            ))}
          </div>
        )}
      </div>
      <div className="event-actions">
        {isTrash ? (
          <>
            <button
              className="secondary small-btn"
              onClick={() => onRestore(event)}
            >
              Restore
            </button>
            <button
              className="danger-icon"
              onClick={() => onDelete(event, "permanent")}
              title="Delete permanently"
              aria-label={`Permanently delete ${event.title}`}
            >
              <Trash2 size={17} />
            </button>
          </>
        ) : (
          <button
            className="danger-icon"
            onClick={() => onDelete(event, "soft")}
            title="Move to trash"
            aria-label={`Move ${event.title} to trash`}
          >
            <Trash2 size={17} />
          </button>
        )}
      </div>
    </article>
  );
}
