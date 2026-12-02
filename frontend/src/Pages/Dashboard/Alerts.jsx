
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Clock,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";

import api from "../../services/api";

import "./Dashboard.css";
import "./Alerts.css";

// Format alert date.
function formatDate(dateValue) {
  if (!dateValue) return "Date unavailable";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Identify alert type.
function getAlertTone(type = "general") {
  const normalized = String(type).toLowerCase();

  if (
    normalized.includes("emergency") ||
    normalized.includes("critical")
  ) {
    return "critical";
  }

  if (
    normalized.includes("warning") ||
    normalized.includes("health")
  ) {
    return "warning";
  }

  if (
    normalized.includes("reminder") ||
    normalized.includes("schedule")
  ) {
    return "reminder";
  }

  return "general";
}

// Single alert card.
function AlertCard({ alert, onMarkRead, isUpdating }) {
  const tone = getAlertTone(alert.alert_type);

  return (
    <article
      className={`clara-alert-card ${tone} ${
        alert.is_read ? "is-read" : "is-unread"
      }`}
    >
      <div className={`clara-alert-icon ${tone}`}>
        {tone === "critical" ? (
          <ShieldAlert size={21} />
        ) : tone === "warning" ? (
          <AlertTriangle size={21} />
        ) : (
          <Bell size={21} />
        )}
      </div>

      <div className="clara-alert-content">
        <div className="clara-alert-title-row">
          <h3>{alert.title}</h3>

          {!alert.is_read && (
            <span className="clara-alert-unread-badge">
              New
            </span>
          )}
        </div>

        <p className="clara-alert-message">
          {alert.message}
        </p>

        <div className="clara-alert-meta">
          <span>
            Patient: <strong>{alert.patient_name}</strong>
          </span>

          <span>
            <Clock size={13} />
            {formatDate(alert.created_at)}
          </span>

          <span className="clara-alert-type">
            {alert.alert_type || "general"}
          </span>
        </div>
      </div>

      <div className="clara-alert-action">
        {alert.is_read ? (
          <span className="clara-alert-read-label">
            <CheckCheck size={16} />
            Read
          </span>
        ) : (
          <button
            type="button"
            className="clara-mark-read-button"
            onClick={() => onMarkRead(alert.id)}
            disabled={isUpdating}
          >
            {isUpdating ? (
              <RefreshCw
                size={15}
                className="clara-spin"
              />
            ) : (
              <Check size={15} />
            )}

            Mark read
          </button>
        )}
      </div>
    </article>
  );
}

// Empty state.
function EmptyAlerts({ filter }) {
  return (
    <div className="clara-alert-empty">
      <div className="clara-alert-empty-icon">
        <Bell size={28} />
      </div>

      <h3>
        {filter === "unread"
          ? "No unread alerts"
          : filter === "read"
          ? "No read alerts"
          : "No alerts yet"}
      </h3>

      <p>
        {filter === "unread"
          ? "You're all caught up. New alerts will appear here."
          : "Patient alerts and reminders will appear here when available."}
      </p>
    </div>
  );
}

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("all");

  const [updatingIds, setUpdatingIds] = useState([]);

  // Fetch all caregiver patient alerts.
  const loadAlerts = useCallback(async () => {
    const token = localStorage.getItem("clara_access_token");
    const role = localStorage.getItem("clara_user_role");

    const loggedIn =
      localStorage.getItem("clara_logged_in") === "true";

    if (!loggedIn || role !== "caregiver" || !token) {
      setAlerts([]);

      setError(
        "Please log in with your caregiver account to view alerts."
      );

      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const patients = await api.get("/patients/");

      if (!Array.isArray(patients)) {
        throw new Error(
          "Unexpected patient data received from server."
        );
      }

      const patientAlertResults = await Promise.all(
        patients.map(async (patient) => {
          const patientAlerts = await api.get(
            `/alerts/patient/${encodeURIComponent(patient.id)}`
          );

          if (!Array.isArray(patientAlerts)) {
            throw new Error(
              `Unexpected alert data for patient ${patient.id}.`
            );
          }

          return patientAlerts.map((alert) => ({
            ...alert,
            patient_name: patient.name || "Unnamed Patient",
          }));
        })
      );

      const combinedAlerts = patientAlertResults
        .flat()
        .sort((a, b) => {
          const dateA = new Date(
            a.created_at || 0
          ).getTime();

          const dateB = new Date(
            b.created_at || 0
          ).getTime();

          return dateB - dateA || b.id - a.id;
        });

      setAlerts(combinedAlerts);
    } catch (err) {
      setError(
        err.message || "Unable to load alerts from the server."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load.
  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  // Alert statistics.
  const unreadCount = alerts.filter(
    (alert) => !alert.is_read
  ).length;

  const readCount = alerts.length - unreadCount;

  // Search and filter alerts.
  const filteredAlerts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return alerts.filter((alert) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "unread" && !alert.is_read) ||
        (filter === "read" && alert.is_read);

      const matchesSearch =
        !query ||
        (alert.title || "").toLowerCase().includes(query) ||
        (alert.message || "").toLowerCase().includes(query) ||
        (alert.patient_name || "").toLowerCase().includes(query) ||
        (alert.alert_type || "").toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [alerts, filter, searchTerm]);

  // Mark alert as read.
  const markAsRead = async (alertId) => {
    if (updatingIds.includes(alertId)) return;

    setUpdatingIds((previous) => [
      ...previous,
      alertId,
    ]);

    try {
      await api.patch(`/alerts/${alertId}/read`);

      setAlerts((previous) =>
        previous.map((alert) =>
          alert.id === alertId
            ? { ...alert, is_read: true }
            : alert
        )
      );
    } catch (err) {
      setError(
        err.message || "Unable to mark this alert as read."
      );
    } finally {
      setUpdatingIds((previous) =>
        previous.filter((id) => id !== alertId)
      );
    }
  };

  return (
    <main className="clara-dashboard clara-alerts-page">

      {/* Header */}
      <section className="clara-welcome-banner clara-alerts-banner">
        <div className="clara-welcome-copy">
          <span className="clara-eyebrow">
            CAREGIVER NOTIFICATIONS
          </span>

          <h1>Alerts & Notifications</h1>

          <p>
            Stay informed about patient reminders, important
            updates and care notifications.
          </p>

          <div className="clara-welcome-trust">
            <ShieldAlert size={16} />
            Keep track of important patient updates.
          </div>
        </div>

        <div className="clara-alerts-banner-icon">
          <Bell size={55} strokeWidth={1.4} />

          <span>{unreadCount}</span>
        </div>
      </section>

      {/* Statistics */}
      <section
        className="clara-stats-grid clara-alert-stats"
        aria-label="Alert statistics"
      >
        <article className="clara-stat-card tone-blue">
          <div className="clara-stat-icon">
            <Bell size={23} />
          </div>

          <div className="clara-stat-copy">
            <p>Total Alerts</p>

            <strong>
              {loading ? "…" : alerts.length}
            </strong>

            <span>All patient notifications</span>
          </div>
        </article>

        <article className="clara-stat-card tone-rose">
          <div className="clara-stat-icon">
            <AlertTriangle size={23} />
          </div>

          <div className="clara-stat-copy">
            <p>Unread Alerts</p>

            <strong>
              {loading ? "…" : unreadCount}
            </strong>

            <span>Require your attention</span>
          </div>
        </article>

        <article className="clara-stat-card tone-green">
          <div className="clara-stat-icon">
            <CheckCheck size={23} />
          </div>

          <div className="clara-stat-copy">
            <p>Read Alerts</p>

            <strong>
              {loading ? "…" : readCount}
            </strong>

            <span>Already reviewed</span>
          </div>
        </article>

        <article className="clara-stat-card tone-violet">
          <div className="clara-stat-icon">
            <ShieldAlert size={23} />
          </div>

          <div className="clara-stat-copy">
            <p>System Status</p>

            <strong>
              {loading ? "…" : error ? "!" : "OK"}
            </strong>

            <span>
              {error ? "Check connection" : "Alerts connected"}
            </span>
          </div>
        </article>
      </section>

      {/* Alerts list */}
      <section className="clara-panel clara-alerts-panel">
        <div className="clara-panel-heading">
          <div>
            <span className="clara-section-kicker">
              NOTIFICATION CENTER
            </span>

            <h2>All Patient Alerts</h2>

            <p>
              Review and manage notifications across your patients.
            </p>
          </div>

          <button
            type="button"
            className="clara-icon-link"
            onClick={loadAlerts}
            disabled={loading}
            title="Refresh alerts"
            aria-label="Refresh alerts"
          >
            <RefreshCw
              size={17}
              className={loading ? "clara-spin" : ""}
            />
          </button>
        </div>

        {/* Search */}
        <div className="clara-alert-toolbar">
          <label className="clara-patient-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search alerts or patients..."
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
              aria-label="Search alerts or patients"
            />
          </label>

          {/* Filters */}
          <div className="clara-alert-filters">
            <button
              type="button"
              className={filter === "all" ? "active" : ""}
              onClick={() => setFilter("all")}
            >
              All
              <span>{alerts.length}</span>
            </button>

            <button
              type="button"
              className={filter === "unread" ? "active" : ""}
              onClick={() => setFilter("unread")}
            >
              Unread
              <span>{unreadCount}</span>
            </button>

            <button
              type="button"
              className={filter === "read" ? "active" : ""}
              onClick={() => setFilter("read")}
            >
              Read
              <span>{readCount}</span>
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="clara-alert-error" role="alert">
            <AlertTriangle size={17} />

            <span>{error}</span>

            <button
              type="button"
              onClick={loadAlerts}
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading / List / Empty */}
        {loading ? (
          <div className="clara-alert-loading">
            <RefreshCw
              size={24}
              className="clara-spin"
            />

            <p>Loading patient alerts...</p>
          </div>
        ) : filteredAlerts.length > 0 ? (
          <div className="clara-alert-list">
            {filteredAlerts.map((alert) => (
              <AlertCard
                key={alert.id}
                alert={alert}
                onMarkRead={markAsRead}
                isUpdating={updatingIds.includes(alert.id)}
              />
            ))}
          </div>
        ) : (
          <EmptyAlerts filter={filter} />
        )}

        <p className="clara-alert-footer-note">
          Alerts are loaded directly from the CLARA backend.
        </p>
      </section>
    </main>
  );
}
