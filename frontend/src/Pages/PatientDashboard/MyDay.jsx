
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pill,
  Utensils,
  Footprints,
  Check,
  MoreHorizontal,
  Bell,
  Volume2,
  Sun,
  Heart,
  Sparkles,
  Brain,
  Users,
  Bed,
  Coffee,
  Droplets,
  Pencil,
  Trash2,
  X,
  Sunrise,
  Moon,
  Smile,
  LoaderCircle,
} from "lucide-react";

import api from "../../services/api";
import "./MyDay.css";

const typeConfig = {
  Activity: { icon: Sparkles, emoji: "✨", color: "purple" },
  Medicine: { icon: Pill, emoji: "💊", color: "pink" },
  Meal: { icon: Utensils, emoji: "🥗", color: "yellow" },
  Exercise: { icon: Footprints, emoji: "🚶", color: "blue" },
};

const getDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatTime = (time) => {
  if (!time) return "";

  const match = String(time).match(/^(\d{1,2}):(\d{2})/);

  if (!match) return String(time);

  const hours = Number(match[1]);
  const minutes = match[2];
  const period = hours >= 12 ? "PM" : "AM";

  return `${hours % 12 || 12}:${minutes} ${period}`;
};

const formatDate = (date) =>
  date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const normalizeActivity = (activity) => {
  const typeMap = {
    activity: "Activity",
    medicine: "Medicine",
    meal: "Meal",
    exercise: "Exercise",
    walk: "Exercise",
  };

  return {
    id: activity.id,
    title: activity.title || "Activity",
    description: activity.description || "",
    time: String(activity.activity_time || "10:00").slice(0, 5),
    type:
      typeMap[
        String(activity.activity_type || "Activity").toLowerCase()
      ] || "Activity",
    done: Boolean(activity.completed),
    date: String(activity.activity_date || "").slice(0, 10),
  };
};

const getActivityIcon = (activity) => {
  const title = (activity.title || "").toLowerCase();

  if (title.includes("water")) return Droplets;
  if (title.includes("brain")) return Brain;
  if (title.includes("family")) return Users;
  if (title.includes("bed")) return Bed;
  if (title.includes("tea")) return Coffee;
  if (title.includes("morning")) return Sunrise;
  if (title.includes("night")) return Moon;

  return typeConfig[activity.type]?.icon || Sparkles;
};

export default function MyDay() {
  const [activities, setActivities] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [view, setView] = useState("Today");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [menuId, setMenuId] = useState(null);

  const [notice, setNotice] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [loadingActivities, setLoadingActivities] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scheduleError, setScheduleError] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    time: "10:00",
    type: "Activity",
  });

  // The patient ID must be set by the patient login flow.
  const patientId = localStorage.getItem("clara_patient_id");

  const loadActivities = useCallback(async () => {
    if (!patientId) {
      setActivities([]);
      setScheduleError(
        "Patient ID is missing. Please log in through the correct patient account."
      );
      setLoadingActivities(false);
      return;
    }

    if (localStorage.getItem("clara_logged_in") !== "true") {
      setActivities([]);
      setScheduleError("Please log in to view your schedule.");
      setLoadingActivities(false);
      return;
    }

    setLoadingActivities(true);
    setScheduleError("");

    try {
      const data = await api.get(`/patients/${patientId}/schedule`);

      if (!Array.isArray(data)) {
        throw new Error("The server returned an invalid schedule.");
      }

      setActivities(data.map(normalizeActivity));
    } catch (error) {
      setScheduleError(
        error.message || "Unable to load your schedule."
      );
    } finally {
      setLoadingActivities(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  useEffect(() => {
    if (!notice) return undefined;

    const timeout = window.setTimeout(() => setNotice(""), 3200);

    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    const closeMenu = () => setMenuId(null);

    window.addEventListener("click", closeMenu);

    return () => window.removeEventListener("click", closeMenu);
  }, []);

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const dayActivities = useMemo(() => {
    const selectedKey = getDateKey(selectedDate);

    return activities
      .filter((item) => item.date === selectedKey)
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [activities, selectedDate]);

  const completedCount = dayActivities.filter(
    (item) => item.done
  ).length;

  const totalCount = dayActivities.length;

  const progress = totalCount
    ? Math.round((completedCount / totalCount) * 100)
    : 0;

  const nextActivity = dayActivities.find((item) => !item.done);

  const hour = new Date().getHours();

  const greeting =
    hour < 12
      ? "Good Morning!"
      : hour < 17
        ? "Good Afternoon!"
        : "Good Evening!";

  const dateIsToday =
    getDateKey(selectedDate) === getDateKey(new Date());

  const changeDate = (amount) => {
    setSelectedDate((current) => {
      const next = new Date(current);
      next.setDate(next.getDate() + amount);
      return next;
    });
  };

  const openAddModal = (type = "Activity") => {
    setEditingId(null);

    setForm({
      title: "",
      description: "",
      time: "10:00",
      type,
    });

    setModalOpen(true);
  };

  const openEditModal = (activity) => {
    setEditingId(activity.id);

    setForm({
      title: activity.title,
      description: activity.description || "",
      time: activity.time || "10:00",
      type: activity.type || "Activity",
    });

    setMenuId(null);
    setModalOpen(true);
  };

  // Create or update a schedule item through the backend.
  const saveActivity = async (event) => {
    event.preventDefault();

    const title = form.title.trim();

    if (!title) {
      setNotice("Please enter an activity name.");
      return;
    }

    if (!patientId) {
      setNotice("Patient ID is missing. Please log in again.");
      return;
    }

    const existingActivity = activities.find(
      (item) => String(item.id) === String(editingId)
    );

    const payload = {
      title,
      description: form.description.trim(),
      activity_date: existingActivity?.date || getDateKey(selectedDate),
      activity_time: form.time,
      activity_type: form.type,
      completed: existingActivity?.done ?? false,
    };

    setSaving(true);
    setScheduleError("");

    try {
      if (editingId !== null) {
        await api.put(`/schedule/${editingId}`, payload);
        setNotice("Activity updated successfully.");
      } else {
        await api.post(`/patients/${patientId}/schedule`, payload);
        setNotice(`${form.type} added to your schedule.`);
      }

      setModalOpen(false);
      setEditingId(null);

      await loadActivities();
    } catch (error) {
      setScheduleError(
        error.message || "Unable to save the activity."
      );
      setNotice(error.message || "Unable to save the activity.");
    } finally {
      setSaving(false);
    }
  };

  // Complete or undo an activity.
  const toggleActivity = async (id) => {
    const activity = activities.find(
      (item) => String(item.id) === String(id)
    );

    if (!activity) return;

    const previousActivities = activities;
    const updatedDone = !activity.done;

    // Optimistically update the UI.
    setActivities((current) =>
      current.map((item) =>
        String(item.id) === String(id)
          ? { ...item, done: updatedDone }
          : item
      )
    );

    try {
      await api.put(`/schedule/${id}`, {
        completed: updatedDone,
      });

      setNotice(
        updatedDone
          ? "Activity marked as completed."
          : "Activity marked as incomplete."
      );
    } catch (error) {
      setActivities(previousActivities);
      setNotice(error.message || "Unable to update the activity.");
    }
  };

  // Delete an activity from the backend.
  const deleteActivity = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this activity?"
    );

    if (!confirmed) return;

    const previousActivities = activities;

    setActivities((current) =>
      current.filter((item) => String(item.id) !== String(id))
    );

    setMenuId(null);

    try {
      await api.delete(`/schedule/${id}`);
      setNotice("Activity removed from your schedule.");
    } catch (error) {
      setActivities(previousActivities);
      setNotice(error.message || "Unable to delete the activity.");
    }
  };

  const speak = (text) => {
    if (!("speechSynthesis" in window)) {
      setNotice("Voice reading is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = "en-IN";
    utterance.rate = 0.88;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const readNextActivity = () => {
    if (!nextActivity) {
      speak(
        totalCount
          ? "Wonderful! You have completed all the activities in your schedule."
          : "There are no activities planned for this day yet."
      );
      return;
    }

    speak(
      `Your next activity is ${nextActivity.title}, at ${formatTime(
        nextActivity.time
      )}. ${nextActivity.description || "Take your time and enjoy."}`
    );
  };

  const readFullSchedule = () => {
    if (!dayActivities.length) {
      speak("There are no activities planned for this day yet.");
      return;
    }

    const schedule = dayActivities
      .map(
        (item) =>
          `${formatTime(item.time)}, ${item.title}. ${
            item.done ? "Completed." : "Not completed yet."
          }`
      )
      .join(". ");

    speak(`Here is your schedule. ${schedule}`);
  };

  const remindMe = (activity) => {
    speak(
      `Friendly reminder. It is time for ${activity.title}, scheduled for ${formatTime(
        activity.time
      )}.`
    );

    setNotice("CLARA is reading your reminder aloud.");
    setMenuId(null);
  };

  const visibleActivities = useMemo(() => {
    if (view === "Today") return dayActivities;

    if (view === "Week") {
      const start = new Date(selectedDate);
      const day = start.getDay();

      start.setDate(start.getDate() - ((day + 6) % 7));
      start.setHours(0, 0, 0, 0);

      const end = new Date(start);
      end.setDate(start.getDate() + 7);

      return activities
        .filter((item) => {
          if (!item.date) return false;

          const date = new Date(`${item.date}T00:00:00`);

          return date >= start && date < end;
        })
        .sort((a, b) => {
          const dateCompare = a.date.localeCompare(b.date);
          return dateCompare || a.time.localeCompare(b.time);
        });
    }

    return activities
      .filter((item) => {
        if (!item.date) return false;

        const date = new Date(`${item.date}T00:00:00`);

        return (
          date.getFullYear() === selectedDate.getFullYear() &&
          date.getMonth() === selectedDate.getMonth()
        );
      })
      .sort((a, b) => {
        const dateCompare = a.date.localeCompare(b.date);
        return dateCompare || a.time.localeCompare(b.time);
      });
  }, [activities, dayActivities, selectedDate, view]);

  return (
    <div className="myday-page">
      <div className="myday-top-row">
        <section className="myday-hero">
          <div className="myday-hero-sun">
            <Sun size={72} strokeWidth={1.7} />
          </div>

          <div className="myday-hero-copy">
            <span className="myday-eyebrow">
              A LITTLE ROUTINE, A LOT OF CARE
            </span>
            <h1>My Day</h1>
            <h2>Your daily routine for a happier, healthier day.</h2>
            <p>
              Stay on track with your medicines, meals, activities and
              special moments.
            </p>
          </div>

          <div className="myday-hero-art" aria-hidden="true">
            <div className="myday-art-note">
              Small steps
              <br />
              Brighter days <Heart size={14} fill="currentColor" />
            </div>
            <div className="myday-art-person">👵🏻</div>
            <div className="myday-art-plant">🪴</div>
          </div>
        </section>

        <section className="myday-greeting">
          <span>{formatDate(new Date())}</span>
          <h2>
            {greeting} <Heart size={20} fill="currentColor" />
          </h2>
          <p>Let's make it a wonderful day.</p>
          <div className="myday-greeting-sparkle">
            <Sparkles size={18} />
          </div>
        </section>
      </div>

      <section className="myday-quick-actions">
        {[
          {
            type: "Activity",
            label: "Add Activity",
            sub: "Add a new task",
            icon: <Plus size={29} />,
            color: "action-purple",
          },
          {
            type: "Medicine",
            label: "Add Medicine",
            sub: "Set medicine reminder",
            icon: <Pill size={27} />,
            color: "action-pink",
          },
          {
            type: "Meal",
            label: "Add Meal",
            sub: "Plan a meal",
            icon: <Utensils size={26} />,
            color: "action-green",
          },
          {
            type: "Exercise",
            label: "Add Exercise",
            sub: "Add walking or activity",
            icon: <Footprints size={27} />,
            color: "action-blue",
          },
        ].map((action) => (
          <button
            key={action.type}
            className={`myday-action-card ${action.color}`}
            onClick={() => openAddModal(action.type)}
          >
            <span className="myday-action-icon">{action.icon}</span>
            <span>
              <strong>{action.label}</strong>
              <small>{action.sub}</small>
            </span>
          </button>
        ))}
      </section>

      {scheduleError && (
        <div className="myday-toast" role="alert">
          {scheduleError}
          <button
            aria-label="Dismiss notification"
            onClick={() => setScheduleError("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="myday-content-grid">
        <section className="myday-schedule-panel">
          <header className="myday-schedule-header">
            <div className="myday-section-heading">
              <CalendarDays size={33} />
              <div>
                <h2>
                  {view === "Today"
                    ? "Today's Schedule"
                    : `${view}'s Schedule`}
                </h2>
                <p>
                  {dateIsToday
                    ? "One step at a time, you've got this."
                    : formatDate(selectedDate)}
                </p>
              </div>
            </div>

            <div className="myday-schedule-controls">
              <div className="myday-date-control">
                <span>{formatDate(selectedDate)}</span>
                <button
                  aria-label="Previous day"
                  onClick={() => changeDate(-1)}
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  aria-label="Next day"
                  onClick={() => changeDate(1)}
                >
                  <ChevronRight size={20} />
                </button>
              </div>

              <div className="myday-view-switch">
                {["Today", "Week", "Month"].map((item) => (
                  <button
                    key={item}
                    className={view === item ? "active" : ""}
                    onClick={() => setView(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </header>

          <div className="myday-schedule-list">
            {loadingActivities ? (
              <div className="myday-empty">
                <LoaderCircle size={36} className="myday-spinning" />
                <h3>Loading your schedule...</h3>
                <p>Fetching your activities from CLARA.</p>
              </div>
            ) : scheduleError ? (
              <div className="myday-empty">
                <CalendarDays size={36} />
                <h3>Schedule unavailable</h3>
                <p>Check your patient login and backend connection.</p>
                <button onClick={loadActivities}>
                  <LoaderCircle size={17} /> Try Again
                </button>
              </div>
            ) : visibleActivities.length === 0 ? (
              <div className="myday-empty">
                <CalendarDays size={36} />
                <h3>A fresh start!</h3>
                <p>No activities planned for this view.</p>
                <button onClick={() => openAddModal("Activity")}>
                  <Plus size={17} /> Add your first activity
                </button>
              </div>
            ) : (
              visibleActivities.map((activity) => {
                const config =
                  typeConfig[activity.type] || typeConfig.Activity;
                const ActivityIcon = getActivityIcon(activity);
                const activityDate = activity.date
                  ? new Date(`${activity.date}T00:00:00`)
                  : new Date();

                return (
                  <article
                    key={activity.id}
                    className={`myday-task-row ${
                      activity.done ? "task-done" : ""
                    }`}
                  >
                    <div className="myday-task-time">
                      {view !== "Today" && (
                        <small>
                          {activityDate.toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}
                        </small>
                      )}
                      <strong>
                        {formatTime(activity.time).split(" ")[0]}
                      </strong>
                      <span>
                        {formatTime(activity.time).split(" ")[1]}
                      </span>
                    </div>

                    <button
                      className={`myday-task-check ${
                        activity.done ? "checked" : ""
                      }`}
                      aria-label={
                        activity.done
                          ? "Mark as not done"
                          : "Mark as done"
                      }
                      onClick={() => toggleActivity(activity.id)}
                    >
                      {activity.done && (
                        <Check size={16} strokeWidth={3} />
                      )}
                    </button>

                    <div
                      className={`myday-task-icon ${config.color}`}
                    >
                      <ActivityIcon size={25} />
                    </div>

                    <div className="myday-task-details">
                      <div className="myday-task-title-line">
                        <h3>{activity.title}</h3>
                        {activity.done && (
                          <span className="myday-done-tag">
                            <Check size={13} /> Completed
                          </span>
                        )}
                      </div>
                      <p>{activity.description || activity.type}</p>
                    </div>

                    <div className="myday-task-actions">
                      {!activity.done ? (
                        <button
                          className="myday-mark-done"
                          onClick={() => toggleActivity(activity.id)}
                        >
                          <Check size={18} /> Mark Done
                        </button>
                      ) : (
                        <button
                          className="myday-undo-button"
                          onClick={() => toggleActivity(activity.id)}
                        >
                          Undo
                        </button>
                      )}

                      <div
                        className="myday-menu-wrap"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <button
                          className="myday-more-button"
                          aria-label={`Options for ${activity.title}`}
                          onClick={() =>
                            setMenuId((current) =>
                              String(current) === String(activity.id)
                                ? null
                                : activity.id
                            )
                          }
                        >
                          <MoreHorizontal size={22} />
                        </button>

                        {String(menuId) === String(activity.id) && (
                          <div className="myday-dropdown">
                            <button
                              onClick={() => openEditModal(activity)}
                            >
                              <Pencil size={15} /> Edit activity
                            </button>
                            <button onClick={() => remindMe(activity)}>
                              <Bell size={15} /> Read reminder
                            </button>
                            <button
                              className="delete-option"
                              onClick={() => deleteActivity(activity.id)}
                            >
                              <Trash2 size={15} /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <footer className="myday-schedule-footer">
            <span>
              <Sparkles size={16} /> Every little step counts.
            </span>
            <button onClick={readFullSchedule}>
              <Volume2 size={17} /> Read schedule aloud
            </button>
          </footer>
        </section>

        <aside className="myday-side-panels">
          <section className="myday-side-card myday-progress-card">
            <header className="myday-side-title">
              <span className="side-title-icon orange">
                <Sun size={20} />
              </span>
              <h2>Today's Progress</h2>
            </header>

            <div className="myday-progress-content">
              <div
                className="myday-progress-ring"
                style={{ "--progress": `${progress}%` }}
                role="img"
                aria-label={`${completedCount} of ${totalCount} activities completed`}
              >
                <div className="myday-progress-inner">
                  <strong>
                    {completedCount}/{totalCount}
                  </strong>
                  <span>Completed</span>
                </div>
              </div>

              <div className="myday-progress-message">
                <Heart size={22} fill="currentColor" />
                <strong>
                  {progress === 100 && totalCount > 0
                    ? "Amazing work!"
                    : progress >= 50
                      ? "You're doing great!"
                      : "Great start!"}
                </strong>
                <p>
                  You've completed {completedCount} of {totalCount}{" "}
                  activities. Keep going!
                </p>
              </div>
            </div>
          </section>

          <section className="myday-side-card myday-next-card">
            <header className="myday-side-title">
              <span className="side-title-icon orange">
                <CalendarDays size={20} />
              </span>
              <h2>Next Activity</h2>
            </header>

            {nextActivity ? (
              <div className="myday-next-content">
                <div className="myday-next-illustration">
                  {typeConfig[nextActivity.type]?.emoji || "🌷"}
                </div>

                <div className="myday-next-info">
                  <h3>{nextActivity.title}</h3>
                  <p>Time: {formatTime(nextActivity.time)}</p>

                  <div className="myday-next-buttons">
                    <button
                      className="myday-mark-done"
                      onClick={() => toggleActivity(nextActivity.id)}
                    >
                      <Check size={16} /> Mark Done
                    </button>
                    <button
                      className="myday-remind-button"
                      onClick={() => remindMe(nextActivity)}
                    >
                      <Bell size={16} /> Remind Me
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="myday-all-done">
                <Smile size={35} />
                <strong>
                  {totalCount ? "All done for now!" : "Nothing scheduled yet"}
                </strong>
                <p>
                  {totalCount
                    ? "Enjoy a relaxing moment."
                    : "Add an activity or ask your caregiver to plan your day."}
                </p>
              </div>
            )}
          </section>

          <section className="myday-side-card myday-ask-card">
            <div className="myday-clara-avatar" aria-hidden="true">
              <span>🤖</span>
              <div className="myday-avatar-headphones">♫</div>
            </div>

            <div className="myday-ask-copy">
              <h2>Ask CLARA</h2>
              <p>
                Let CLARA read your next activity or your daily schedule.
              </p>

              <button onClick={readNextActivity} disabled={speaking}>
                {speaking ? (
                  <LoaderCircle size={18} className="myday-spinning" />
                ) : (
                  <Volume2 size={18} />
                )}
                {speaking ? "Reading..." : "Read My Next Activity"}
              </button>

              {speaking && (
                <button
                  className="myday-stop-speaking"
                  onClick={() => {
                    window.speechSynthesis.cancel();
                    setSpeaking(false);
                  }}
                >
                  Stop voice
                </button>
              )}
            </div>
          </section>

          <section className="myday-side-card myday-inspiration-card">
            <header className="myday-side-title">
              <span className="myday-inspiration-sun">
                <Sun size={25} />
              </span>
              <h2>Today's Inspiration</h2>
            </header>

            <div className="myday-inspiration-content">
              <p>
                Every small step today is a step towards a brighter
                tomorrow. <Heart size={17} fill="currentColor" />
              </p>
              <span aria-hidden="true">🌷</span>
            </div>
          </section>
        </aside>
      </div>

      {notice && (
        <div className="myday-toast" role="status">
          <Check size={17} /> {notice}
          <button
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {modalOpen && (
        <div
          className="myday-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setModalOpen(false);
            }
          }}
        >
          <section
            className="myday-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="myday-modal-title"
          >
            <header className="myday-modal-header">
              <div>
                <span className="myday-modal-eyebrow">
                  {editingId ? "MAKE A CHANGE" : "PLAN A LITTLE MOMENT"}
                </span>
                <h2 id="myday-modal-title">
                  {editingId ? "Edit Activity" : `Add ${form.type}`}
                </h2>
                <p>We'll keep it simple, one step at a time.</p>
              </div>

              <button
                className="myday-modal-close"
                onClick={() => setModalOpen(false)}
                aria-label="Close form"
                disabled={saving}
              >
                <X size={21} />
              </button>
            </header>

            <form onSubmit={saveActivity}>
              <label>
                Activity name *
                <input
                  autoFocus
                  required
                  maxLength={70}
                  value={form.title}
                  onChange={(event) =>
                    setForm({ ...form, title: event.target.value })
                  }
                  placeholder="e.g. Afternoon walk"
                />
              </label>

              <label>
                A short note
                <textarea
                  rows={3}
                  maxLength={180}
                  value={form.description}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      description: event.target.value,
                    })
                  }
                  placeholder="Add a gentle reminder or helpful detail"
                />
              </label>

              <div className="myday-form-row">
                <label>
                  Time *
                  <input
                    required
                    type="time"
                    value={form.time}
                    onChange={(event) =>
                      setForm({ ...form, time: event.target.value })
                    }
                  />
                </label>

                <label>
                  Category *
                  <select
                    value={form.type}
                    onChange={(event) =>
                      setForm({ ...form, type: event.target.value })
                    }
                  >
                    <option>Activity</option>
                    <option>Medicine</option>
                    <option>Meal</option>
                    <option>Exercise</option>
                  </select>
                </label>
              </div>

              {form.type === "Medicine" && (
                <p className="myday-medicine-note">
                  <Pill size={16} /> CLARA can read a reminder aloud when
                  you press "Remind Me". This does not create a background
                  alarm.
                </p>
              )}

              {scheduleError && (
                <p className="myday-medicine-note" role="alert">
                  {scheduleError}
                </p>
              )}

              <div className="myday-modal-actions">
                <button
                  type="button"
                  className="myday-cancel-button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="myday-save-button"
                  disabled={saving}
                >
                  {saving ? (
                    <LoaderCircle size={18} className="myday-spinning" />
                  ) : (
                    <Check size={18} />
                  )}
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Add to My Day"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
