import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import {
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Plus,
  RefreshCw,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { api, apiErrorMessage, getSocketUrl, tokenStore } from "./api";
import CategoryManager from "./components/CategoryManager";
import ConfirmDeleteModal from "./components/ConfirmDeleteModal";
import EventCard from "./components/EventCard";
import EventModal from "./components/EventModal";
import Login from "./components/Login";
import type { Category, EventItem, User } from "./types";

type EventFilter = "ALL" | "PUBLISHED" | "SCHEDULED";
type DeleteTarget = { event: EventItem; mode: "soft" | "permanent" };

function App() {
  const [token, setToken] = useState(tokenStore.get());
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(Boolean(token));
  const [page, setPage] = useState<"events" | "categories">("events");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filter, setFilter] = useState<EventFilter>("ALL");
  const [trash, setTrash] = useState(false);
  const [modal, setModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  function signOut(message?: string) {
    tokenStore.clear();
    setToken("");
    setUser(null);
    if (message) setNotice(message);
  }

  function onLogin(newToken: string, newUser: User) {
    tokenStore.set(newToken);
    setToken(newToken);
    setUser(newUser);
    setNotice("");
  }

  useEffect(() => {
    if (!token) {
      setCheckingSession(false);
      return;
    }

    let active = true;
    api
      .get<{ user: User }>("/auth/me")
      .then(({ data }) => {
        if (active) setUser(data.user);
      })
      .catch((error: unknown) => {
        if (active) signOut(apiErrorMessage(error, "Session expired"));
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token || !user) return;
    const socket: Socket = io(getSocketUrl(), {
      auth: { userId: user.id, token },
    });
    socket.on("session:revoked", (payload: { reason: string }) =>
      signOut(payload.reason),
    );
    return () => {
      socket.disconnect();
    };
  }, [token, user?.id]);

  async function loadEvents() {
    setLoading(true);
    try {
      const endpoint = trash
        ? "/events/admin/trash"
        : `/events/admin?status=${filter}`;
      const { data } = await api.get<{ events: EventItem[] }>(endpoint);
      setEvents(data.events);
    } catch (error) {
      setNotice(apiErrorMessage(error, "Could not load events"));
    } finally {
      setLoading(false);
    }
  }

  async function loadCategories() {
    try {
      const { data } = await api.get<{ categories: Category[] }>("/categories");
      setCategories(data.categories);
    } catch (error) {
      setNotice(apiErrorMessage(error, "Could not load categories"));
    }
  }

  useEffect(() => {
    if (!token || !user) return;
    if (page === "events") void loadEvents();
    else void loadCategories();
  }, [token, user?.id, page, filter, trash]);

  function deleteEvent(event: EventItem, mode: "soft" | "permanent") {
    setDeleteTarget({ event, mode });
    setDeleteError("");
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteBusy) return;
    const { event, mode } = deleteTarget;
    setDeleteBusy(true);
    try {
      await api.delete(`/events/${event.id}?mode=${mode}`);
      setDeleteTarget(null);
      setNotice(
        mode === "soft" ? "Event moved to trash" : "Event permanently deleted",
      );
      await loadEvents();
    } catch (error) {
      setDeleteError(apiErrorMessage(error, "Delete failed"));
    } finally {
      setDeleteBusy(false);
    }
  }

  async function restoreEvent(event: EventItem) {
    try {
      await api.patch(`/events/${event.id}/restore`);
      setNotice("Event restored");
      await loadEvents();
    } catch (error) {
      setNotice(apiErrorMessage(error, "Restore failed"));
    }
  }

  async function logout() {
    try {
      await api.post("/auth/logout");
      signOut();
    } catch (error) {
      signOut(apiErrorMessage(error, "Could not contact the server to sign out"));
    }
  }

  if (checkingSession) {
    return <main className="session-loading">Restoring your session…</main>;
  }
  if (!token || !user) {
    return <Login onLogin={onLogin} notice={notice} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="side-brand">
          <div className="brand-mark small">
            <CalendarDays size={19} />
          </div>
          <span>
            Event<span className="brand-light">Desk</span>
          </span>
        </div>
        <div className="side-label">WORKSPACE</div>
        <button
          className={`nav-item ${page === "events" ? "active" : ""}`}
          onClick={() => {
            setPage("events");
            setTrash(false);
          }}
          aria-label="Events"
          title="Events"
        >
          <LayoutDashboard size={18} />
          Events
        </button>
        <button
          className={`nav-item ${page === "categories" ? "active" : ""}`}
          onClick={() => setPage("categories")}
          aria-label="Categories"
          title="Categories"
        >
          <Tags size={18} />
          Categories
        </button>
        <div className="sidebar-bottom">
          <div className="user-chip">
            <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
            <div>
              <b>{user.name}</b>
              <span>Administrator</span>
            </div>
          </div>
          <button
            className="nav-item logout"
            onClick={() => void logout()}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="crumb">Workspace /</span>{" "}
            <b>{page === "events" ? "Events" : "Categories"}</b>
          </div>
          <div className="top-user">
            {user.name}
            <span className="online-dot" />
          </div>
        </header>
        <section className="content">
          {notice && (
            <div className="notice" role="status">
              {notice}
              <button onClick={() => setNotice("")} aria-label="Dismiss message">
                <X size={15} />
              </button>
            </div>
          )}
          {page === "events" ? (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">CONTENT MANAGEMENT</p>
                  <h1>{trash ? "Deleted events" : "Events"}</h1>
                  <p className="muted">
                    Create, schedule and manage your event listings.
                  </p>
                </div>
                <div className="heading-actions">
                  <button
                    className="secondary"
                    onClick={() => {
                      setTrash((current) => !current);
                      setFilter("ALL");
                    }}
                  >
                    <Trash2 size={16} />
                    {trash ? "All events" : "Trash"}
                  </button>
                  {!trash && (
                    <button
                      className="primary"
                      onClick={() => {
                        void loadCategories();
                        setModal(true);
                      }}
                    >
                      <Plus size={17} />
                      Create event
                    </button>
                  )}
                </div>
              </div>
              <div className="toolbar">
                <div className="tabs" aria-label="Filter events">
                  {(["ALL", "PUBLISHED", "SCHEDULED"] as const).map((status) => (
                    <button
                      key={status}
                      className={filter === status ? "selected" : ""}
                      onClick={() => {
                        setFilter(status);
                        setTrash(false);
                      }}
                    >
                      {status === "ALL"
                        ? "All events"
                        : status === "PUBLISHED"
                          ? "Published"
                          : "Waiting to publish"}
                    </button>
                  ))}
                </div>
                <button
                  className="icon-button"
                  onClick={() => void loadEvents()}
                  title="Refresh"
                  aria-label="Refresh events"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
              <div className="event-list">
                {loading ? (
                  <div className="empty">Loading events…</div>
                ) : events.length === 0 ? (
                  <div className="empty">
                    <div className="empty-icon">
                      <CalendarDays />
                    </div>
                    <b>No events found</b>
                    <span>Events matching this view will appear here.</span>
                  </div>
                ) : (
                  events.map((event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      isTrash={trash}
                      onDelete={deleteEvent}
                      onRestore={restoreEvent}
                    />
                  ))
                )}
              </div>
            </>
          ) : (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">CONTENT STRUCTURE</p>
                  <h1>Categories</h1>
                  <p className="muted">
                    Organize events with parent and child categories.
                  </p>
                </div>
              </div>
              <CategoryManager
                categories={categories}
                onError={setNotice}
                onCreated={() => {
                  void loadCategories();
                  setNotice("Category created");
                }}
              />
            </>
          )}
        </section>
      </main>
      {modal && (
        <EventModal
          categories={categories}
          onClose={() => setModal(false)}
          onError={setNotice}
          onCreated={() => {
            setModal(false);
            setNotice("Event created successfully");
            void loadEvents();
          }}
        />
      )}
      {deleteTarget && (
        <ConfirmDeleteModal
          event={deleteTarget.event}
          mode={deleteTarget.mode}
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => {
            if (deleteBusy) return;
            setDeleteTarget(null);
            setDeleteError("");
          }}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </div>
  );
}

export default App;
