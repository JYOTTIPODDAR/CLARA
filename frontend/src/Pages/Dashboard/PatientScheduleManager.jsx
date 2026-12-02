
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import api from "../../services/api";
import "./PatientScheduleManager.css";

const emptyForm = {
  title: "",
  description: "",
  activity_time: "10:00",
  activity_type: "Activity",
};

const activityTypes = ["Activity", "Medicine", "Meal", "Exercise"];

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function displayDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function displayTime(value) {
  if (!value) return "Time not set";

  const match = String(value).match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value;

  const hours = Number(match[1]);
  const period = hours >= 12 ? "PM" : "AM";

  return `${hours % 12 || 12}:${match[2]} ${period}`;
}

function normalizeSchedule(item) {
  return {
    id: item.id,
    title: item.title || "Untitled activity",
    description: item.description || "",
    activity_date: String(item.activity_date || "").slice(0, 10),
    activity_time: String(item.activity_time || "10:00").slice(0, 5),
    activity_type: activityTypes.includes(item.activity_type)
      ? item.activity_type
      : "Activity",
    completed: Boolean(item.completed),
  };
}

export default function PatientScheduleManager({ patientId }) {
  const [activities, setActivities] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const selectedDateKey = localDateKey(selectedDate);

  const loadActivities = useCallback(async () => {
    if (!patientId || !/^\d+$/.test(String(patientId))) {
      setActivities([]);
      setError("Invalid patient ID. Please reopen this patient's profile.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await api.get(`/patients/${patientId}/schedule`);

      if (!Array.isArray(result)) {
        throw new Error("The server returned an invalid schedule.");
      }

      setActivities(result.map(normalizeSchedule));
    } catch (err) {
      setError(err.message || "Unable to load the patient's schedule.");
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  useEffect(() => {
    if (!notice) return undefined;

    const timer = window.setTimeout(() => setNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const dayActivities = useMemo(() => {
    return activities
      .filter((item) => item.activity_date === selectedDateKey)
      .sort((a, b) => a.activity_time.localeCompare(b.activity_time));
  }, [activities, selectedDateKey]);

  const totalCount = dayActivities.length;
  const completedCount = dayActivities.filter((item) => item.completed).length;
  const pendingCount = totalCount - completedCount;
  const progress = totalCount
    ? Math.round((completedCount / totalCount) * 100)
    : 0;

  function changeDate(offset) {
    setSelectedDate((current) => {
      const next = new Date(current);
      next.setDate(next.getDate() + offset);
      return next;
    });
  }

  function openAddForm() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function openEditForm(activity) {
    setEditingId(activity.id);
    setForm({
      title: activity.title,
      description: activity.description,
      activity_time: activity.activity_time,
      activity_type: activity.activity_type,
    });
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditingId(null);
    setForm({ ...emptyForm });
  }

  async function saveActivity(event) {
    event.preventDefault();

    const title = form.title.trim();
    if (!title) {
      setError("Please enter an activity name.");
      return;
    }

    const existing = activities.find(
      (item) => String(item.id) === String(editingId)
    );

    const payload = {
      title,
      description: form.description.trim(),
      activity_date: existing?.activity_date || selectedDateKey,
      activity_time: form.activity_time,
      activity_type: form.activity_type,
      completed: existing?.completed ?? false,
    };

    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (editingId !== null) {
        await api.put(`/schedule/${editingId}`, payload);
        setNotice("Activity updated successfully.");
      } else {
        await api.post(`/patients/${patientId}/schedule`, payload);
        setNotice("Activity added successfully.");
      }

      setFormOpen(false);
      setEditingId(null);
      setForm({ ...emptyForm });
      await loadActivities();
    } catch (err) {
      setError(err.message || "Unable to save the activity.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleCompleted(activity) {
    setBusyId(activity.id);
    setError("");
    setNotice("");

    const newCompleted = !activity.completed;

    try {
      await api.put(`/schedule/${activity.id}`, {
        completed: newCompleted,
      });

      setActivities((current) =>
        current.map((item) =>
          String(item.id) === String(activity.id)
            ? { ...item, completed: newCompleted }
            : item
        )
      );

      setNotice(
        newCompleted
          ? "Activity marked as completed."
          : "Activity marked as pending."
      );
    } catch (err) {
      setError(err.message || "Unable to update activity status.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteActivity(activity) {
    const confirmed = window.confirm(
      `Delete "${activity.title}" from this patient's schedule?`
    );

    if (!confirmed) return;

    setBusyId(activity.id);
    setError("");
    setNotice("");

    try {
      await api.delete(`/schedule/${activity.id}`);

      setActivities((current) =>
        current.filter((item) => String(item.id) !== String(activity.id))
      );

      if (String(editingId) === String(activity.id)) closeForm();

      setNotice("Activity deleted successfully.");
    } catch (err) {
      setError(err.message || "Unable to delete activity.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="care-schedule">
      <header className="care-schedule-header">
        <div className="care-schedule-heading">
          <span className="care-schedule-heading-icon">
            <CalendarDays size={21} />
          </span>
          <div>
            <h2>Patient Daily Schedule</h2>
            <p>Manage this patient's daily activities and routine.</p>
          </div>
        </div>

        <div className="care-schedule-header-actions">
          <button
            type="button"
            className="care-schedule-button"
            onClick={loadActivities}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            type="button"
            className="care-schedule-button care-schedule-primary"
            onClick={openAddForm}
          >
            <Plus size={16} />
            Add Activity
          </button>
        </div>
      </header>

      <div className="care-schedule-datebar">
        <button
          type="button"
          className="care-schedule-date-arrow"
          onClick={() => changeDate(-1)}
          aria-label="Previous day"
        >
          <ChevronLeft size={19} />
        </button>

        <div className="care-schedule-date-label">
          <CalendarDays size={17} />
          <strong>{displayDate(selectedDateKey)}</strong>
        </div>

        <button
          type="button"
          className="care-schedule-date-arrow"
          onClick={() => changeDate(1)}
          aria-label="Next day"
        >
          <ChevronRight size={19} />
        </button>

        <button
          type="button"
          className="care-schedule-today"
          onClick={() => setSelectedDate(new Date())}
        >
          Today
        </button>

        <label className="care-schedule-date-picker">
          <span>Choose date</span>
          <input
            type="date"
            value={selectedDateKey}
            onChange={(event) => {
              if (!event.target.value) return;
              setSelectedDate(new Date(`${event.target.value}T00:00:00`));
            }}
          />
        </label>
      </div>

      <div className="care-schedule-stats">
        <article className="care-schedule-stat">
          <span className="care-schedule-stat-icon total">
            <CalendarDays size={18} />
          </span>
          <div>
            <span>Total activities</span>
            <strong>{totalCount}</strong>
          </div>
        </article>

        <article className="care-schedule-stat">
          <span className="care-schedule-stat-icon completed">
            <Check size={18} />
          </span>
          <div>
            <span>Completed</span>
            <strong>{completedCount}</strong>
          </div>
        </article>

        <article className="care-schedule-stat">
          <span className="care-schedule-stat-icon pending">
            <Clock size={18} />
          </span>
          <div>
            <span>Pending</span>
            <strong>{pendingCount}</strong>
          </div>
        </article>
      </div>

      <div className="care-schedule-progress">
        <div className="care-schedule-progress-copy">
          <span>Daily completion</span>
          <strong>{progress}%</strong>
        </div>
        <div
          className="care-schedule-progress-track"
          role="progressbar"
          aria-label="Daily activity completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>

      {error && (
        <div className="care-schedule-message error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="care-schedule-message success" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">
            <X size={16} />
          </button>
        </div>
      )}

      {formOpen && (
        <form className="care-schedule-form" onSubmit={saveActivity}>
          <div className="care-schedule-form-heading">
            <h3>{editingId !== null ? "Edit Activity" : "Add New Activity"}</h3>
            <button
              type="button"
              className="care-schedule-icon-button"
              onClick={closeForm}
              disabled={saving}
              aria-label="Close form"
            >
              <X size={18} />
            </button>
          </div>

          <label htmlFor="care-schedule-title">Activity name *</label>
          <input
            id="care-schedule-title"
            value={form.title}
            maxLength={200}
            onChange={(event) =>
              setForm((current) => ({ ...current, title: event.target.value }))
            }
            placeholder="e.g. Morning medicine"
            required
            disabled={saving}
          />

          <label htmlFor="care-schedule-description">Description</label>
          <textarea
            id="care-schedule-description"
            rows={3}
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
            placeholder="Add helpful instructions (optional)"
            disabled={saving}
          />

          <div className="care-schedule-form-row">
            <div>
              <label htmlFor="care-schedule-time">Time *</label>
              <input
                id="care-schedule-time"
                type="time"
                value={form.activity_time}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    activity_time: event.target.value,
                  }))
                }
                required
                disabled={saving}
              />
            </div>

            <div>
              <label htmlFor="care-schedule-type">Activity type</label>
              <select
                id="care-schedule-type"
                value={form.activity_type}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    activity_type: event.target.value,
                  }))
                }
                disabled={saving}
              >
                {activityTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="care-schedule-form-hint">
            Date: {displayDate(
              activities.find((item) => String(item.id) === String(editingId))
                ?.activity_date || selectedDateKey
            )}
          </p>

          <div className="care-schedule-form-actions">
            <button
              type="button"
              className="care-schedule-button"
              onClick={closeForm}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="care-schedule-button care-schedule-primary"
              disabled={saving}
            >
              {saving ? (
                <LoaderCircle size={16} className="care-schedule-spin" />
              ) : (
                <Save size={16} />
              )}
              {saving ? "Saving..." : editingId !== null ? "Save Changes" : "Save Activity"}
            </button>
          </div>
        </form>
      )}

      <div className="care-schedule-list">
        {loading ? (
          <div className="care-schedule-empty">
            <LoaderCircle size={28} className="care-schedule-spin" />
            <strong>Loading schedule...</strong>
            <p>Fetching activities for this patient.</p>
          </div>
        ) : dayActivities.length === 0 ? (
          <div className="care-schedule-empty">
            <CalendarDays size={30} />
            <strong>No activities for this day</strong>
            <p>Add an activity or select another date to view the schedule.</p>
            <button
              type="button"
              className="care-schedule-button care-schedule-primary"
              onClick={openAddForm}
            >
              <Plus size={16} /> Add First Activity
            </button>
          </div>
        ) : (
          dayActivities.map((activity) => (
            <article
              key={activity.id}
              className={`care-schedule-item ${
                activity.completed ? "is-completed" : ""
              }`}
            >
              <button
                type="button"
                className={`care-schedule-check ${
                  activity.completed ? "checked" : ""
                }`}
                onClick={() => toggleCompleted(activity)}
                disabled={busyId === activity.id}
                aria-label={
                  activity.completed
                    ? `Undo completion for ${activity.title}`
                    : `Mark ${activity.title} completed`
                }
              >
                {busyId === activity.id ? (
                  <LoaderCircle size={15} className="care-schedule-spin" />
                ) : activity.completed ? (
                  <Check size={16} />
                ) : null}
              </button>

              <div className="care-schedule-item-time">
                <Clock size={14} />
                <span>{displayTime(activity.activity_time)}</span>
              </div>

              <div className="care-schedule-item-content">
                <div className="care-schedule-item-title-row">
                  <h3>{activity.title}</h3>
                  <span className={`care-schedule-type type-${activity.activity_type.toLowerCase()}`}>
                    {activity.activity_type}
                  </span>
                  {activity.completed && (
                    <span className="care-schedule-completed-label">Completed</span>
                  )}
                </div>
                {activity.description && <p>{activity.description}</p>}
              </div>

              <div className="care-schedule-item-actions">
                <button
                  type="button"
                  className="care-schedule-icon-button"
                  title="Edit activity"
                  aria-label={`Edit ${activity.title}`}
                  onClick={() => openEditForm(activity)}
                  disabled={busyId === activity.id || saving}
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="care-schedule-icon-button delete"
                  title="Delete activity"
                  aria-label={`Delete ${activity.title}`}
                  onClick={() => deleteActivity(activity)}
                  disabled={busyId === activity.id || saving}
                >
                  {busyId === activity.id ? (
                    <LoaderCircle size={15} className="care-schedule-spin" />
                  ) : (
                    <Trash2 size={15} />
                  )}
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {!loading && dayActivities.length > 0 && (
        <footer className="care-schedule-footer">
          <span>
            {completedCount} of {totalCount} activities completed
          </span>
          <span>{pendingCount} pending</span>
        </footer>
      )}
    </section>
  );
}
