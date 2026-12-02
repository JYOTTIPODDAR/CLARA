import { useCallback, useEffect, useMemo, useState } from "react";
import {
  UserPlus,
  Users,
  Search,
  Pencil,
  Trash2,
  X,
  Mail,
  Lock,
  Languages,
  Calendar,
  CalendarDays,
  Clock,
  Plus,
  Check,
  RefreshCw,
} from "lucide-react";

import api from "../../services/api";
import "./PatientProfile.css";

const emptyForm = {
  name: "",
  email: "",
  password: "",
  age: "",
  language: "Hindi",
  notes: "",
};

function getToday() {
  const now = new Date();
  const local = new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  );
  return local.toISOString().slice(0, 10);
}

const emptyActivity = {
  title: "",
  description: "",
  date: getToday(),
  time: "10:00",
  type: "Activity",
};

function getCurrentCaregiverKey() {
  if (localStorage.getItem("clara_user_role") !== "caregiver") {
    return "";
  }

  return (
    localStorage.getItem("clara_user_email")?.trim().toLowerCase() ||
    ""
  );
}

function normalizeTime(time) {
  if (!time) return "10:00";

  const value = String(time);

  const match = value.match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
  );

  if (!match) return value.slice(0, 5);

  let hours = Number(match[1]);
  const minutes = match[2];
  const period = match[3].toUpperCase();

  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;

  return `${String(hours).padStart(2, "0")}:${minutes}`;
}

function activityFromApi(item) {
  return {
    ...item,
    date: item.activity_date || item.date || getToday(),
    time: normalizeTime(item.activity_time || item.time),
    type: item.activity_type || item.type || "Activity",
    done: Boolean(item.completed ?? item.done),
    completed: Boolean(item.completed ?? item.done),
  };
}

function activityToApi(form) {
  return {
    title: form.title.trim(),
    description: form.description.trim() || null,
    activity_date: form.date,
    activity_time: form.time,
    activity_type: form.type,
  };
}

export default function PatientProfile() {
  const [patients, setPatients] = useState([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [savingPatient, setSavingPatient] = useState(false);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [schedulePatient, setSchedulePatient] = useState(null);
  const [schedule, setSchedule] = useState([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [savingActivity, setSavingActivity] = useState(false);

  const [activityForm, setActivityForm] = useState(emptyActivity);
  const [editingActivityId, setEditingActivityId] = useState(null);
  const [scheduleError, setScheduleError] = useState("");

  const caregiverKey = getCurrentCaregiverKey();

  // Load patients from FastAPI
  const loadPatients = useCallback(async () => {
    if (
      localStorage.getItem("clara_user_role") !== "caregiver" ||
      !localStorage.getItem("clara_access_token")
    ) {
      setPatients([]);
      setError("Please log in with your caregiver account first.");
      setLoadingPatients(false);
      return;
    }

    setLoadingPatients(true);

    try {
      const data = await api.get("/patients/");

      setPatients(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(
        err.message || "Could not load patients from the server."
      );
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  // Search patients
  const caregiverPatients = patients;

  const filteredPatients = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return caregiverPatients;

    return caregiverPatients.filter((patient) =>
      `${patient.name || ""} ${patient.email || ""} ${patient.id || ""}`
        .toLowerCase()
        .includes(query)
    );
  }, [caregiverPatients, search]);

  // Open Add Patient form
  function openAddForm() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  // Open Edit Patient form
  function openEditForm(patient) {
    setForm({
      name: patient.name || "",
      email: patient.email || "",
      password: "",
      age: patient.age ?? "",
      language: patient.language || "Hindi",
      notes: patient.notes || "",
    });

    setEditingId(patient.id);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // Create or update patient using the backend API
  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (
      !caregiverKey ||
      !localStorage.getItem("clara_access_token")
    ) {
      setError("Please log in with your caregiver account first.");
      return;
    }

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();

    if (!name || !email) {
      setError("Please enter the patient's name and email.");
      return;
    }

    if (
      !editingId &&
      (!form.password || form.password.length < 8)
    ) {
      setError(
        "Temporary password must contain at least 8 characters."
      );
      return;
    }

    const patientData = {
      name,
      email,
      age: form.age === "" ? null : Number(form.age),
      language: form.language,
      notes: form.notes.trim() || null,
    };

    setSavingPatient(true);

    try {
      if (editingId) {
        await api.put(`/patients/${editingId}`, patientData);
      } else {
        await api.post("/patients/", {
          ...patientData,
          password: form.password,
        });
      }

      await loadPatients();

      setSuccess(
        editingId
          ? "Patient details updated successfully."
          : "Patient added successfully."
      );

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);
    } catch (err) {
      setError(err.message || "Could not save patient details.");
    } finally {
      setSavingPatient(false);
    }
  }

  // Delete patient
  async function deletePatient(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this patient?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await api.delete(`/patients/${id}`);

      setPatients((previous) =>
        previous.filter((patient) => patient.id !== id)
      );

      if (schedulePatient?.id === id) {
        setSchedulePatient(null);
      }

      setSuccess("Patient deleted successfully.");
    } catch (err) {
      setError(err.message || "Could not delete patient.");
    }
  }

  // Load a patient's schedule from the backend
  async function openSchedule(patient) {
    setSchedulePatient(patient);
    setSchedule([]);
    setActivityForm(emptyActivity);
    setEditingActivityId(null);
    setScheduleError("");
    setLoadingSchedule(true);

    try {
      const data = await api.get(
        `/patients/${patient.id}/schedule`
      );

      setSchedule(
        Array.isArray(data) ? data.map(activityFromApi) : []
      );
    } catch (err) {
      setScheduleError(
        err.message || "Could not load this patient's schedule."
      );
    } finally {
      setLoadingSchedule(false);
    }
  }

  async function refreshSchedule(patientId) {
    const data = await api.get(
      `/patients/${patientId}/schedule`
    );

    setSchedule(
      Array.isArray(data) ? data.map(activityFromApi) : []
    );
  }

  // Create or update a schedule activity
  async function saveActivity(event) {
    event.preventDefault();
    setScheduleError("");

    if (!schedulePatient) {
      setScheduleError("Please select a valid patient.");
      return;
    }

    if (
      !activityForm.title.trim() ||
      !activityForm.date ||
      !activityForm.time
    ) {
      setScheduleError(
        "Please enter an activity name, date and time."
      );
      return;
    }

    setSavingActivity(true);

    try {
      const payload = activityToApi(activityForm);

      if (editingActivityId) {
        await api.put(
          `/schedule/${editingActivityId}`,
          payload
        );

        setSuccess("Schedule activity updated.");
      } else {
        await api.post(
          `/patients/${schedulePatient.id}/schedule`,
          payload
        );

        setSuccess("Schedule activity added.");
      }

      await refreshSchedule(schedulePatient.id);

      setActivityForm(emptyActivity);
      setEditingActivityId(null);
    } catch (err) {
      setScheduleError(
        err.message || "Could not save the schedule activity."
      );
    } finally {
      setSavingActivity(false);
    }
  }

  function editActivity(activity) {
    setEditingActivityId(activity.id);

    setActivityForm({
      title: activity.title || "",
      description: activity.description || "",
      date: activity.date || getToday(),
      time: normalizeTime(activity.time),
      type: [
        "Activity",
        "Medicine",
        "Meal",
        "Exercise",
      ].includes(activity.type)
        ? activity.type
        : "Activity",
    });

    setScheduleError("");
  }

  // Delete a schedule activity
  async function deleteActivity(activityId) {
    if (!window.confirm("Delete this schedule activity?")) {
      return;
    }

    if (!schedulePatient) return;

    setScheduleError("");

    try {
      await api.delete(`/schedule/${activityId}`);

      setSchedule((previous) =>
        previous.filter(
          (item) => String(item.id) !== String(activityId)
        )
      );

      setSuccess("Schedule activity deleted.");

      if (String(editingActivityId) === String(activityId)) {
        setEditingActivityId(null);
        setActivityForm(emptyActivity);
      }
    } catch (err) {
      setScheduleError(
        err.message || "Could not delete the schedule activity."
      );
    }
  }

  // Mark schedule activity complete or incomplete
  async function toggleCompleted(activity) {
    if (!schedulePatient) return;

    const completed = !(
      activity.completed ??
      activity.done ??
      false
    );

    setScheduleError("");

    try {
      await api.put(`/schedule/${activity.id}`, {
        completed,
      });

      setSchedule((previous) =>
        previous.map((item) =>
          String(item.id) === String(activity.id)
            ? { ...item, completed, done: completed }
            : item
        )
      );
    } catch (err) {
      setScheduleError(
        err.message || "Could not update activity status."
      );
    }
  }

  return (
    <section className="section-page patient-profile-page">
      <div className="patient-page-header">
        <div>
          <span className="patient-eyebrow">CARE MANAGEMENT</span>
          <h1>Patient Profiles</h1>
          <p>
            Manage patient information, login accounts and daily schedules.
          </p>
        </div>

        <button
          className="patient-primary-btn"
          onClick={openAddForm}
          disabled={!caregiverKey}
        >
          <UserPlus size={18} />
          Add Patient
        </button>
      </div>

      {!caregiverKey && (
        <div className="patient-form-error" role="alert">
          Please log in with your caregiver account first.
        </div>
      )}

      {error && (
        <div className="patient-form-error" role="alert">
          {error}
          <button
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="patient-success" role="status">
          {success}
          <button
            onClick={() => setSuccess("")}
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="patient-stats-grid">
        <div className="patient-stat-card">
          <div className="patient-stat-icon">
            <Users size={22} />
          </div>
          <div>
            <span>Total Patients</span>
            <strong>{caregiverPatients.length}</strong>
          </div>
        </div>

        <div className="patient-stat-card">
          <div className="patient-stat-icon">
            <CalendarDays size={22} />
          </div>
          <div>
            <span>Manage Schedules</span>
            <strong>{caregiverPatients.length}</strong>
          </div>
        </div>
      </div>

      <div className="patient-list-card">
        <div className="patient-list-header">
          <div>
            <h2>Your Patients</h2>
            <p>
              View profiles and manage each patient's daily routine.
            </p>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div className="patient-search">
              <Search size={18} />
              <input
                type="search"
                placeholder="Search patients..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <button
              className="patient-icon-btn"
              onClick={loadPatients}
              title="Refresh patient list"
              aria-label="Refresh patient list"
              disabled={loadingPatients}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {loadingPatients ? (
          <div className="patient-empty-state">
            <h3>Loading patients...</h3>
            <p>Fetching patient records from the CLARA server.</p>
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="patient-empty-state">
            <div className="patient-empty-icon">
              <Users size={30} />
            </div>

            <h3>
              {search
                ? "No matching patients"
                : "No patients added yet"}
            </h3>

            <p>
              {search
                ? "Try searching with a different name or email."
                : "Add your first patient to get started with CLARA."}
            </p>

            {!search && (
              <button
                className="patient-primary-btn"
                onClick={openAddForm}
                disabled={!caregiverKey}
              >
                <UserPlus size={18} />
                Add First Patient
              </button>
            )}
          </div>
        ) : (
          <div className="patient-table-wrap">
            <table className="patient-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Age</th>
                  <th>Language</th>
                  <th>Login Email</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredPatients.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <div className="patient-name-cell">
                        <div className="patient-avatar">
                          {(patient.name || "?")
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div>
                          <strong>{patient.name}</strong>
                          <span>Patient ID: {patient.id}</span>
                        </div>
                      </div>
                    </td>

                    <td>{patient.age ?? "—"}</td>
                    <td>{patient.language || "Hindi"}</td>
                    <td>{patient.email}</td>

                    <td>
                      <div className="patient-actions">
                        <button
                          className="patient-icon-btn"
                          onClick={() => openSchedule(patient)}
                          title="Manage schedule"
                          aria-label={`Manage schedule for ${patient.name}`}
                        >
                          <CalendarDays size={17} />
                        </button>

                        <button
                          className="patient-icon-btn"
                          onClick={() => openEditForm(patient)}
                          title="Edit patient"
                          aria-label={`Edit ${patient.name}`}
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          className="patient-icon-btn patient-delete-btn"
                          onClick={() => deletePatient(patient.id)}
                          title="Delete patient"
                          aria-label={`Delete ${patient.name}`}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Patient Modal */}
      {showForm && (
        <div
          className="patient-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !savingPatient
            ) {
              setShowForm(false);
            }
          }}
        >
          <div
            className="patient-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-form-title"
          >
            <div className="patient-modal-header">
              <div>
                <h2 id="patient-form-title">
                  {editingId ? "Edit Patient" : "Add New Patient"}
                </h2>
                <p>
                  Enter the patient's details and login credentials.
                </p>
              </div>

              <button
                className="patient-icon-btn"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
                disabled={savingPatient}
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="patient-form">
              <label>
                Full Name *
                <span className="patient-input-wrap">
                  <Users size={18} />
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Enter patient name"
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </span>
              </label>

              <div className="patient-form-row">
                <label>
                  Age
                  <span className="patient-input-wrap">
                    <Calendar size={18} />
                    <input
                      name="age"
                      type="number"
                      min="0"
                      max="120"
                      value={form.age}
                      onChange={handleChange}
                      placeholder="Age"
                    />
                  </span>
                </label>

                <label>
                  Preferred Language
                  <span className="patient-input-wrap">
                    <Languages size={18} />
                    <select
                      name="language"
                      value={form.language}
                      onChange={handleChange}
                    >
                      <option>Hindi</option>
                      <option>English</option>
                      <option>Bengali</option>
                      <option>Marathi</option>
                      <option>Tamil</option>
                      <option>Telugu</option>
                    </select>
                  </span>
                </label>
              </div>

              <label>
                Patient Login Email *
                <span className="patient-input-wrap">
                  <Mail size={18} />
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="patient@example.com"
                    autoComplete="off"
                    required
                  />
                </span>
              </label>

              <label>
                {editingId
                  ? "Password"
                  : "Temporary Password *"}
                <span className="patient-input-wrap">
                  <Lock size={18} />
                  <input
                    name="password"
                    type="password"
                    value={form.password}
                    onChange={handleChange}
                    placeholder={
                      editingId
                        ? "Password change is not enabled"
                        : "At least 8 characters"
                    }
                    autoComplete="new-password"
                    minLength={8}
                    required={!editingId}
                    disabled={Boolean(editingId)}
                  />
                </span>
              </label>

              <label>
                Care Notes
                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  placeholder="Add relevant care preferences or notes..."
                  rows={3}
                />
              </label>

              {error && (
                <div className="patient-form-error" role="alert">
                  {error}
                </div>
              )}

              <div className="patient-form-note">
                Patient information is saved by the CLARA backend.
                Passwords are hashed on the server and are never displayed.
              </div>

              <div className="patient-form-actions">
                <button
                  type="button"
                  className="patient-secondary-btn"
                  onClick={() => {
                    setShowForm(false);
                    setError("");
                  }}
                  disabled={savingPatient}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="patient-primary-btn"
                  disabled={savingPatient}
                >
                  {savingPatient
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Create Patient"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Patient Schedule Modal */}
      {schedulePatient && (
        <div
          className="patient-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !savingActivity
            ) {
              setSchedulePatient(null);
            }
          }}
        >
          <div
            className="patient-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-modal-title"
          >
            <div className="patient-modal-header">
              <div>
                <h2 id="schedule-modal-title">Manage Schedule</h2>
                <p>Patient: {schedulePatient.name}</p>
              </div>

              <button
                className="patient-icon-btn"
                onClick={() => setSchedulePatient(null)}
                aria-label="Close schedule"
              >
                <X size={21} />
              </button>
            </div>

            <form className="patient-form" onSubmit={saveActivity}>
              <label>
                Activity Name *
                <span className="patient-input-wrap">
                  <CalendarDays size={18} />
                  <input
                    value={activityForm.title}
                    onChange={(event) =>
                      setActivityForm({
                        ...activityForm,
                        title: event.target.value,
                      })
                    }
                    placeholder="e.g. Breakfast"
                    required
                    maxLength={70}
                  />
                </span>
              </label>

              <label>
                Description
                <textarea
                  value={activityForm.description}
                  onChange={(event) =>
                    setActivityForm({
                      ...activityForm,
                      description: event.target.value,
                    })
                  }
                  placeholder="Helpful details or a gentle reminder"
                  rows={2}
                  maxLength={180}
                />
              </label>

              <div className="patient-form-row">
                <label>
                  Date *
                  <span className="patient-input-wrap">
                    <Calendar size={18} />
                    <input
                      type="date"
                      value={activityForm.date}
                      onChange={(event) =>
                        setActivityForm({
                          ...activityForm,
                          date: event.target.value,
                        })
                      }
                      required
                    />
                  </span>
                </label>

                <label>
                  Time *
                  <span className="patient-input-wrap">
                    <Clock size={18} />
                    <input
                      type="time"
                      value={activityForm.time}
                      onChange={(event) =>
                        setActivityForm({
                          ...activityForm,
                          time: event.target.value,
                        })
                      }
                      required
                    />
                  </span>
                </label>
              </div>

              <label>
                Category *
                <span className="patient-input-wrap">
                  <CalendarDays size={18} />
                  <select
                    value={activityForm.type}
                    onChange={(event) =>
                      setActivityForm({
                        ...activityForm,
                        type: event.target.value,
                      })
                    }
                  >
                    <option>Activity</option>
                    <option>Medicine</option>
                    <option>Meal</option>
                    <option>Exercise</option>
                  </select>
                </span>
              </label>

              {scheduleError && (
                <div className="patient-form-error" role="alert">
                  {scheduleError}
                </div>
              )}

              <div className="patient-form-actions">
                {editingActivityId && (
                  <button
                    type="button"
                    className="patient-secondary-btn"
                    onClick={() => {
                      setEditingActivityId(null);
                      setActivityForm(emptyActivity);
                      setScheduleError("");
                    }}
                  >
                    Cancel Edit
                  </button>
                )}

                <button
                  type="submit"
                  className="patient-primary-btn"
                  disabled={savingActivity}
                >
                  <Plus size={17} />
                  {savingActivity
                    ? "Saving..."
                    : editingActivityId
                    ? "Save Changes"
                    : "Add Activity"}
                </button>
              </div>
            </form>

            <div style={{ marginTop: 20 }}>
              <h3 style={{ marginBottom: 12 }}>
                Saved Activities ({schedule.length})
              </h3>

              {loadingSchedule ? (
                <p>Loading schedule...</p>
              ) : schedule.length === 0 ? (
                <p>
                  No activities yet. Add the patient's first activity above.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gap: 10,
                    maxHeight: 280,
                    overflowY: "auto",
                  }}
                >
                  {[...schedule]
                    .sort((a, b) =>
                      `${a.date || ""} ${a.time || ""}`.localeCompare(
                        `${b.date || ""} ${b.time || ""}`
                      )
                    )
                    .map((activity) => (
                      <div
                        key={activity.id}
                        style={{
                          border: "1px solid #e2e8f0",
                          borderRadius: 12,
                          padding: 12,
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <strong>{activity.title || "Activity"}</strong>

                          <p style={{ margin: "4px 0", fontSize: 13 }}>
                            {activity.date || "No date"} ·{" "}
                            {normalizeTime(activity.time)}
                          </p>

                          <small>
                            {activity.type || "Activity"}
                            {activity.description
                              ? ` — ${activity.description}`
                              : ""}
                          </small>

                          <div style={{ marginTop: 5, fontSize: 12 }}>
                            {(activity.completed ?? activity.done)
                              ? "Completed"
                              : "Not completed"}
                          </div>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: 6,
                            flexShrink: 0,
                          }}
                        >
                          <button
                            type="button"
                            className="patient-icon-btn"
                            title="Toggle completed"
                            onClick={() => toggleCompleted(activity)}
                          >
                            <Check size={16} />
                          </button>

                          <button
                            type="button"
                            className="patient-icon-btn"
                            title="Edit activity"
                            onClick={() => editActivity(activity)}
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            type="button"
                            className="patient-icon-btn patient-delete-btn"
                            title="Delete activity"
                            onClick={() => deleteActivity(activity.id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}