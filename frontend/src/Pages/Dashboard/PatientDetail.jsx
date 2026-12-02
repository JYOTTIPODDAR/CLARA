
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  FileText,
  Heart,
  MessageCircle,
  Mic,
  NotebookPen,
  UserRound,
  Activity,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  RefreshCw,
  Image as ImageIcon,
  Maximize2,
} from "lucide-react";

import api from "../../services/api";
import PatientInsights from "./PatientInsights";
import PatientScheduleManager from "./PatientScheduleManager";
import "./PatientDetail.css";

const sections = [
  { label: "Overview", Icon: Activity, target: "patient-overview" },
  { label: "Conversations", Icon: MessageCircle, target: "patient-conversations" },
  { label: "Daily Report", Icon: CalendarDays, target: "patient-daily-report" },
  { label: "Manage Activities", Icon: CalendarDays, target: "patient-activities" },
  { label: "Mood & Insights", Icon: Heart, target: "patient-mood" },
  { label: "Memories", Icon: NotebookPen, target: "patient-memories" },
  { label: "Voice Profile", Icon: Mic, target: "patient-voice" },
  { label: "Alerts", Icon: Bell, target: "patient-alerts" },
  { label: "Caregiver Notes", Icon: FileText, target: "patient-notes" },
];

const emptyMemoryForm = {
  title: "",
  category: "Family",
  description: "",
};

const memoryCategories = [
  "Family",
  "Friends",
  "Childhood",
  "Important Events",
  "Preferences",
  "Daily Life",
  "General",
];

function SectionHeading({ title, subtitle }) {
  return (
    <div className="patient-detail-section-heading">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
  );
}

function getMemoryContent(item) {
  try {
    const parsed = JSON.parse(item.content || "");

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return {
        title: parsed.title || "Untitled Memory",
        category: parsed.category || item.category || "General",
        description: parsed.description || "",
        date: parsed.date || item.created_at || null,
        image: parsed.image || parsed.imageUrl || parsed.photo || null,
      };
    }
  } catch {
    // Older memories can contain plain text.
  }

  return {
    title: "Saved Memory",
    category: item.category || "General",
    description: item.content || "",
    date: item.created_at || null,
    image: null,
  };
}

function formatMemoryDate(dateValue) {
  if (!dateValue) return "Date unavailable";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function PatientDetail() {
  const navigate = useNavigate();
  const { patientId } = useParams();

  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Patient alerts states
  const [patientAlerts, setPatientAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState("");

  // Existing memories states
  const [memories, setMemories] = useState([]);
  const [memoriesLoading, setMemoriesLoading] = useState(true);
  const [memoriesError, setMemoriesError] = useState("");
  const [memoryNotice, setMemoryNotice] = useState("");
  const [memorySaving, setMemorySaving] = useState(false);
  const [memoryDeletingId, setMemoryDeletingId] = useState(null);
  const [editingMemoryId, setEditingMemoryId] = useState(null);
  const [showMemoryForm, setShowMemoryForm] = useState(false);
  const [memoryForm, setMemoryForm] = useState(emptyMemoryForm);
  const [selectedMemoryImage, setSelectedMemoryImage] = useState(null);
  const [memoryImage, setMemoryImage] = useState("");
  const [memoryImageError, setMemoryImageError] = useState("");

  // Load patient details
  useEffect(() => {
    let cancelled = false;

    async function loadPatient() {
      const loggedIn =
        localStorage.getItem("clara_logged_in") === "true";
      const role = localStorage.getItem("clara_user_role");
      const token = localStorage.getItem("clara_access_token");

      if (!loggedIn || role !== "caregiver" || !token) {
        setError("Please log in with your caregiver account.");
        setLoading(false);
        return;
      }

      if (!patientId || !/^\d+$/.test(patientId)) {
        setError("Invalid patient ID.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setPatient(null);

      try {
        const data = await api.get(`/patients/${patientId}`);

        if (!cancelled) setPatient(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Unable to load this patient's details."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPatient();

    return () => {
      cancelled = true;
    };
  }, [patientId]);

  // Load alerts belonging to this patient
  const loadPatientAlerts = useCallback(async () => {
    if (!patientId || !/^\d+$/.test(patientId)) {
      setPatientAlerts([]);
      setAlertsLoading(false);
      setAlertsError("Invalid patient ID.");
      return;
    }

    setAlertsLoading(true);
    setAlertsError("");

    try {
      const response = await api.get(
        `/alerts/patient/${encodeURIComponent(patientId)}`
      );

      if (!Array.isArray(response)) {
        throw new Error("Unexpected alert data received.");
      }

      const sortedAlerts = [...response].sort((a, b) => {
        const dateA = new Date(a.created_at || 0).getTime();
        const dateB = new Date(b.created_at || 0).getTime();

        return dateB - dateA;
      });

      setPatientAlerts(sortedAlerts);
    } catch (err) {
      setAlertsError(
        err.message || "Unable to load this patient's alerts."
      );
    } finally {
      setAlertsLoading(false);
    }
  }, [patientId]);

  // Automatically refresh patient alerts every 10 seconds
  useEffect(() => {
    loadPatientAlerts();

    const intervalId = setInterval(loadPatientAlerts, 10000);

    return () => clearInterval(intervalId);
  }, [loadPatientAlerts]);

  // Count only unread alerts
  const pendingAlertCount = patientAlerts.filter(
    (alert) => !alert.is_read
  ).length;

  // Load patient memories
  const loadPatientMemories = useCallback(async () => {
    if (!patientId || !/^\d+$/.test(patientId)) {
      setMemories([]);
      setMemoriesLoading(false);
      setMemoriesError("Invalid patient ID.");
      return;
    }

    setMemoriesLoading(true);
    setMemoriesError("");

    try {
      const response = await api.get(
        `/patients/${patientId}/memories`
      );

      const records = Array.isArray(response)
        ? response
        : Array.isArray(response?.memories)
          ? response.memories
          : [];

      setMemories(
        records.map((item) => {
          const details = getMemoryContent(item);

          return {
            id: item.id,
            title: details.title,
            category: details.category,
            description: details.description,
            date: details.date,
            image: details.image,
            importance: item.importance ?? 1,
          };
        })
      );
    } catch (err) {
      setMemoriesError(
        err.message || "Unable to load this patient's memories."
      );
    } finally {
      setMemoriesLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadPatientMemories();
  }, [loadPatientMemories]);

  // Close memory image preview with Escape key
  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") setSelectedMemoryImage(null);
    }

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  function scrollToSection(target) {
    document.getElementById(target)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function openPage(path) {
    navigate(path);
  }

  function resetMemoryForm() {
    setMemoryForm(emptyMemoryForm);
    setEditingMemoryId(null);
    setShowMemoryForm(false);
    setMemoryImage("");
    setMemoryImageError("");
  }

  function startAddingMemory() {
    setMemoryNotice("");
    setMemoriesError("");
    setMemoryImageError("");
    setMemoryForm(emptyMemoryForm);
    setMemoryImage("");
    setEditingMemoryId(null);
    setShowMemoryForm(true);
  }

  function startEditingMemory(memory) {
    setMemoryNotice("");
    setMemoriesError("");

    setMemoryForm({
      title: memory.title === "Saved Memory" ? "" : memory.title,
      category: memory.category || "General",
      description: memory.description || "",
    });

    setMemoryImage(memory.image || "");
    setMemoryImageError("");

    setEditingMemoryId(memory.id);
    setShowMemoryForm(true);

    document.getElementById("patient-memory-form")?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }

  // Save or update patient memory
  async function savePatientMemory(event) {
    event.preventDefault();

    const title = memoryForm.title.trim();
    const description = memoryForm.description.trim();
    const category = memoryForm.category.trim() || "General";

    if (!title || !description) {
      setMemoriesError(
        "Please enter both a memory title and description."
      );
      return;
    }

    setMemorySaving(true);
    setMemoriesError("");
    setMemoryNotice("");

    const existingMemory = memories.find(
      (memory) => memory.id === editingMemoryId
    );

    const content = JSON.stringify({
      title,
      category,
      description,
      date: existingMemory?.date || new Date().toISOString(),
      image: memoryImage || null,
    });

    const payload = {
      category: category.toLowerCase().replace(/\s+/g, "_").slice(0, 50),
      content,
      source: "caregiver-dashboard",
      importance: existingMemory?.importance ?? 1,
    };

    try {
      if (editingMemoryId !== null) {
        await api.put(`/memories/${editingMemoryId}`, payload);
        setMemoryNotice("Memory updated successfully.");
      } else {
        await api.post(`/patients/${patientId}/memories`, payload);
        setMemoryNotice("Memory added successfully.");
      }

      resetMemoryForm();
      await loadPatientMemories();
    } catch (err) {
      setMemoriesError(
        err.message || "Unable to save the memory. Please try again."
      );
    } finally {
      setMemorySaving(false);
    }
  }

  // Delete patient memory
  async function deletePatientMemory(memoryId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this memory?"
    );

    if (!confirmed) return;

    setMemoryDeletingId(memoryId);
    setMemoriesError("");
    setMemoryNotice("");

    try {
      await api.delete(`/memories/${memoryId}`);

      setMemories((current) =>
        current.filter((memory) => memory.id !== memoryId)
      );

      if (editingMemoryId === memoryId) resetMemoryForm();

      setMemoryNotice("Memory deleted successfully.");
    } catch (err) {
      setMemoriesError(
        err.message || "Unable to delete the memory."
      );
    } finally {
      setMemoryDeletingId(null);
    }
  }

  // Loading state
  if (loading) {
    return (
      <div className="patient-detail-page">
        <button
          type="button"
          className="patient-detail-back"
          onClick={() => navigate("/dashboard/patient")}
        >
          <ArrowLeft size={17} /> Back to Patients
        </button>

        <section className="patient-detail-empty">
          <UserRound size={38} />
          <h1>Loading patient details...</h1>
          <p>Fetching this patient's information from CLARA.</p>
        </section>
      </div>
    );
  }

  // Error state
  if (error || !patient) {
    return (
      <div className="patient-detail-page">
        <button
          type="button"
          className="patient-detail-back"
          onClick={() => navigate("/dashboard/patient")}
        >
          <ArrowLeft size={17} /> Back to Patients
        </button>

        <section className="patient-detail-empty">
          <UserRound size={38} />
          <h1>Patient details unavailable</h1>
          <p>
            {error || "This patient could not be found in your account."}
          </p>

          <button
            type="button"
            className="patient-detail-primary"
            onClick={() => navigate("/dashboard/patient")}
          >
            Open Patient List
          </button>
        </section>
      </div>
    );
  }

  const patientAge =
    patient.age != null ? `${patient.age} years` : "Not provided";

  const patientLanguage = patient.language || "Hindi";

  const patientNotes =
    patient.notes?.trim() || "No care notes added yet.";

  return (
    <div className="patient-detail-page">
      <button
        type="button"
        className="patient-detail-back"
        onClick={() => navigate("/dashboard/patient")}
      >
        <ArrowLeft size={17} /> Back to Patients
      </button>

      {/* Patient Header */}
      <section className="patient-detail-header">
        <div className="patient-detail-identity">
          <div className="patient-detail-avatar">
            <UserRound size={42} />
          </div>

          <div className="patient-detail-identity-copy">
            <p className="patient-detail-eyebrow">PATIENT PROFILE</p>

            <h1>{patient.name || "Unnamed Patient"}</h1>

            <p>
              Patient ID: {patient.id} <span>•</span> {patientAge}
            </p>

            <div className="patient-detail-status">
              <span className="patient-detail-status-dot" />
              Patient profile saved
            </div>
          </div>
        </div>

        <div className="patient-detail-header-actions">
          <button
            type="button"
            className="patient-detail-secondary"
            onClick={() => openPage("/dashboard/conversations")}
          >
            <MessageCircle size={17} /> Conversations
          </button>

          <button
            type="button"
            className="patient-detail-primary"
            onClick={() => openPage("/dashboard/alerts")}
          >
            <Bell size={17} /> View Alerts
          </button>
        </div>
      </section>

      {/* Patient Section Navigation */}
      <nav className="patient-detail-tabs" aria-label="Patient sections">
        {sections.map(({ label, Icon, target }) => (
          <button
            type="button"
            className="patient-detail-tab"
            key={target}
            onClick={() => scrollToSection(target)}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </nav>

      {/* Patient Statistics */}
      <section className="patient-detail-stats" id="patient-overview">
        <article className="patient-detail-stat-card">
          <span className="patient-detail-stat-icon purple">
            <MessageCircle size={21} />
          </span>

          <div>
            <p>Today's Conversations</p>
            <strong>—</strong>
            <small>Conversation statistics pending</small>
          </div>
        </article>

        <article className="patient-detail-stat-card">
          <span className="patient-detail-stat-icon green">
            <Heart size={21} />
          </span>

          <div>
            <p>Latest Recorded Mood</p>
            <strong>—</strong>
            <small>See Mood & Insights below</small>
          </div>
        </article>

        {/* Pending Alerts - Connected to Backend */}
        <article className="patient-detail-stat-card">
          <span className="patient-detail-stat-icon orange">
            <Bell size={21} />
          </span>

          <div>
            <p>Pending Alerts</p>

            <strong>
              {alertsLoading
                ? "…"
                : alertsError
                  ? "!"
                  : pendingAlertCount}
            </strong>

            <small>
              {alertsError
                ? "Unable to load alerts"
                : alertsLoading
                  ? "Loading alerts..."
                  : pendingAlertCount > 0
                    ? "Require caregiver attention"
                    : "No pending alerts"}
            </small>
          </div>
        </article>

        <article className="patient-detail-stat-card">
          <span className="patient-detail-stat-icon blue">
            <CalendarDays size={21} />
          </span>

          <div>
            <p>Daily Activities</p>
            <strong>—</strong>
            <small>See Daily Report below</small>
          </div>
        </article>
      </section>

      <div className="patient-detail-content-grid">
        {/* Recent Activity */}
        <section
          className="patient-detail-panel"
          id="patient-conversations"
        >
          <SectionHeading
            title="Recent Activity"
            subtitle="Review this patient's recent activity."
          />

          <div className="patient-detail-activity-list">
            <article className="patient-detail-activity">
              <span className="patient-detail-activity-icon">
                <MessageCircle size={19} />
              </span>

              <div className="patient-detail-activity-copy">
                <strong>CLARA Conversations</strong>
                <p>Conversation history will be connected here.</p>
              </div>

              <time>—</time>
            </article>

            <article className="patient-detail-activity">
              <span className="patient-detail-activity-icon">
                <Activity size={19} />
              </span>

              <div className="patient-detail-activity-copy">
                <strong>Patient Activity</strong>
                <p>Activity history will be connected here.</p>
              </div>

              <time>—</time>
            </article>

            <article className="patient-detail-activity">
              <span className="patient-detail-activity-icon">
                <NotebookPen size={19} />
              </span>

              <div className="patient-detail-activity-copy">
                <strong>Memory Reminder</strong>
                <p>
                  Saved memory history will appear in the Memories section.
                </p>
              </div>

              <time>—</time>
            </article>
          </div>

          <p className="patient-detail-disclaimer">
            Recent activity summaries are not connected yet.
          </p>

          <button
            type="button"
            className="patient-detail-link"
            onClick={() => openPage("/dashboard/conversations")}
          >
            Open Conversations{" "}
            <ArrowLeft className="patient-detail-link-arrow" size={15} />
          </button>
        </section>

        {/* Patient Information */}
        <section
          className="patient-detail-panel"
          id="patient-information"
        >
          <SectionHeading
            title="Patient Information"
            subtitle="Details loaded from the CLARA backend."
          />

          <dl className="patient-detail-info-list">
            <div>
              <dt>Patient ID</dt>
              <dd>{patient.id}</dd>
            </div>

            <div>
              <dt>Age</dt>
              <dd>{patientAge}</dd>
            </div>

            <div>
              <dt>Relationship</dt>
              <dd>Not provided</dd>
            </div>

            <div>
              <dt>Preferred language</dt>
              <dd>{patientLanguage}</dd>
            </div>

            <div>
              <dt>Latest mood</dt>
              <dd>See Mood & Insights</dd>
            </div>

            <div>
              <dt>Login email</dt>
              <dd>{patient.email || "Not provided"}</dd>
            </div>

            <div>
              <dt>Account status</dt>
              <dd>{patient.is_active ? "Active" : "Inactive"}</dd>
            </div>
          </dl>
        </section>

        {/* Patient Daily Activity Management */}
        <section
          className="patient-detail-panel"
          id="patient-activities"
          style={{ gridColumn: "1 / -1" }}
        >
          <PatientScheduleManager patientId={patientId} />
        </section>

        {/* Mood Analytics and Daily Report */}
        <section
          className="patient-detail-panel"
          style={{ gridColumn: "1 / -1" }}
        >
          <PatientInsights patientId={patientId} />
        </section>

        {/* Patient Memories */}
        <section
          className="patient-detail-panel patient-memory-panel"
          id="patient-memories"
        >
          <SectionHeading
            title="Patient Memories"
            subtitle={`Saved memories for ${patient.name || "this patient"}.`}
          />

          <div className="patient-memory-toolbar">
            <div className="patient-memory-count">
              <NotebookPen size={19} />

              <span>
                {memories.length}{" "}
                {memories.length === 1 ? "memory" : "memories"}
              </span>
            </div>

            <div className="patient-memory-toolbar-actions">
              <button
                type="button"
                className="patient-memory-button patient-memory-refresh"
                onClick={() => {
                  setMemoryNotice("");
                  loadPatientMemories();
                }}
                disabled={memoriesLoading}
              >
                <RefreshCw size={16} />
                Refresh
              </button>

              <button
                type="button"
                className="patient-memory-button patient-memory-add"
                onClick={startAddingMemory}
              >
                <Plus size={17} /> Add Memory
              </button>
            </div>
          </div>

          {memoriesError && (
            <div
              className="patient-memory-message patient-memory-error"
              role="alert"
            >
              {memoriesError}
            </div>
          )}

          {memoryNotice && (
            <div
              className="patient-memory-message patient-memory-success"
              role="status"
            >
              {memoryNotice}
            </div>
          )}

          {/* Memory Add/Edit Form */}
          {showMemoryForm && (
            <form
              id="patient-memory-form"
              className="patient-memory-form"
              onSubmit={savePatientMemory}
            >
              <div className="patient-memory-form-heading">
                <h3>
                  {editingMemoryId !== null
                    ? "Edit Memory"
                    : "Add New Memory"}
                </h3>

                <button
                  type="button"
                  className="patient-memory-icon-button"
                  onClick={resetMemoryForm}
                  aria-label="Close memory form"
                  disabled={memorySaving}
                >
                  <X size={19} />
                </button>
              </div>

              <label htmlFor="patient-memory-title">
                Memory title
              </label>

              <input
                id="patient-memory-title"
                type="text"
                value={memoryForm.title}
                onChange={(event) =>
                  setMemoryForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder="Example: Favourite childhood story"
                maxLength={200}
                required
                disabled={memorySaving}
              />

              <label htmlFor="patient-memory-category">
                Category
              </label>

              <select
                id="patient-memory-category"
                value={memoryForm.category}
                onChange={(event) =>
                  setMemoryForm((current) => ({
                    ...current,
                    category: event.target.value,
                  }))
                }
                disabled={memorySaving}
              >
                {memoryCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <label htmlFor="patient-memory-description">
                Description
              </label>

              <textarea
                id="patient-memory-description"
                value={memoryForm.description}
                onChange={(event) =>
                  setMemoryForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="Write the memory..."
                rows={4}
                required
                disabled={memorySaving}
              />

              <label htmlFor="patient-memory-image-input">
                Memory photo (optional)
              </label>

              <input
                id="patient-memory-image-input"
                className="patient-memory-file-input"
                type="file"
                accept="image/*"
                disabled={memorySaving}
                onChange={(event) => {
                  const file = event.target.files?.[0];

                  setMemoryImageError("");

                  if (!file) return;

                  if (!file.type.startsWith("image/")) {
                    setMemoryImageError("Please choose an image file.");
                    event.target.value = "";
                    return;
                  }

                  if (file.size > 5 * 1024 * 1024) {
                    setMemoryImageError(
                      "Please choose an image smaller than 5 MB."
                    );
                    event.target.value = "";
                    return;
                  }

                  const reader = new FileReader();

                  reader.onload = () => {
                    if (typeof reader.result === "string") {
                      setMemoryImage(reader.result);
                    } else {
                      setMemoryImageError(
                        "Could not read this image. Please try another."
                      );
                    }
                  };

                  reader.onerror = () => {
                    setMemoryImageError(
                      "Could not read this image. Please try another."
                    );
                  };

                  reader.readAsDataURL(file);
                }}
              />

              {memoryImageError && (
                <p
                  className="patient-memory-image-error"
                  role="alert"
                >
                  {memoryImageError}
                </p>
              )}

              {memoryImage && (
                <div className="patient-memory-upload-preview">
                  <img
                    src={memoryImage}
                    alt="Selected memory preview"
                  />

                  <button
                    type="button"
                    className="patient-memory-button patient-memory-cancel"
                    onClick={() => {
                      setMemoryImage("");
                      setMemoryImageError("");

                      const input = document.getElementById(
                        "patient-memory-image-input"
                      );

                      if (input) input.value = "";
                    }}
                    disabled={memorySaving}
                  >
                    Remove photo
                  </button>
                </div>
              )}

              <div className="patient-memory-form-actions">
                <button
                  type="button"
                  className="patient-memory-button patient-memory-cancel"
                  onClick={resetMemoryForm}
                  disabled={memorySaving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="patient-memory-button patient-memory-add"
                  disabled={memorySaving}
                >
                  <Save size={16} />

                  {memorySaving
                    ? "Saving..."
                    : editingMemoryId !== null
                      ? "Save Changes"
                      : "Save Memory"}
                </button>
              </div>
            </form>
          )}

          {/* Memory Loading State */}
          {memoriesLoading ? (
            <div className="patient-memory-empty">
              <RefreshCw size={25} />
              <strong>Loading memories...</strong>
            </div>
          ) : memories.length === 0 ? (
            <div className="patient-memory-empty">
              <NotebookPen size={30} />
              <strong>No memories found</strong>

              <p>
                Add a memory for this patient. Saved memories will remain
                available after you refresh the page.
              </p>

              {!showMemoryForm && (
                <button
                  type="button"
                  className="patient-memory-button patient-memory-add"
                  onClick={startAddingMemory}
                >
                  <Plus size={17} /> Add First Memory
                </button>
              )}
            </div>
          ) : (
            <div className="patient-memory-list">
              {memories.map((memory) => (
                <article
                  className="patient-memory-card"
                  key={memory.id}
                >
                  <div className="patient-memory-card-top">
                    <div className="patient-memory-card-icon">
                      <Heart size={19} />
                    </div>

                    <div className="patient-memory-card-heading">
                      <h3>{memory.title}</h3>

                      <span className="patient-memory-category">
                        {memory.category}
                      </span>
                    </div>

                    <div className="patient-memory-card-actions">
                      <button
                        type="button"
                        className="patient-memory-icon-button"
                        onClick={() => startEditingMemory(memory)}
                        title="Edit memory"
                        aria-label={`Edit ${memory.title}`}
                        disabled={
                          memorySaving || memoryDeletingId !== null
                        }
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        type="button"
                        className="patient-memory-icon-button patient-memory-delete"
                        onClick={() => deletePatientMemory(memory.id)}
                        title="Delete memory"
                        aria-label={`Delete ${memory.title}`}
                        disabled={
                          memorySaving ||
                          memoryDeletingId === memory.id
                        }
                      >
                        {memoryDeletingId === memory.id
                          ? <RefreshCw size={16} />
                          : <Trash2 size={16} />}
                      </button>
                    </div>
                  </div>

                  {memory.image && (
                    <button
                      type="button"
                      className="patient-memory-image-button"
                      onClick={() =>
                        setSelectedMemoryImage(memory.image)
                      }
                      aria-label={`Open image for ${memory.title}`}
                    >
                      <img
                        src={memory.image}
                        alt={memory.title}
                        loading="lazy"
                        className="patient-memory-image"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />

                      <span>
                        <Maximize2 size={14} />
                        Click to view full image
                      </span>
                    </button>
                  )}

                  <p className="patient-memory-description">
                    {memory.description || "No description provided."}
                  </p>

                  <div className="patient-memory-card-footer">
                    <span>
                      {memory.image ? (
                        <>
                          <ImageIcon size={13} /> Image attached
                        </>
                      ) : (
                        "Saved memory"
                      )}
                    </span>

                    <time>{formatMemoryDate(memory.date)}</time>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Voice Profile */}
        <section className="patient-detail-panel" id="patient-voice">
          <SectionHeading
            title="Voice Profile"
            subtitle="Voice interaction preferences."
          />

          <div className="patient-detail-placeholder">
            <Mic size={26} />
            <strong>Voice profile integration pending</strong>

            <p>
              Patient-specific voice preferences will appear after
              voice settings are connected.
            </p>
          </div>

          <button
            type="button"
            className="patient-detail-link"
            onClick={() => openPage("/dashboard/voice")}
          >
            Open Voice Assistant{" "}
            <ArrowLeft className="patient-detail-link-arrow" size={15} />
          </button>
        </section>

        {/* Patient Alerts */}
        <section className="patient-detail-panel" id="patient-alerts">
          <SectionHeading
            title="Patient Alerts"
            subtitle={`Alerts for ${patient.name || "this patient"}.`}
          />

          {alertsLoading ? (
            <div className="patient-detail-placeholder">
              <RefreshCw size={26} />
              <strong>Loading patient alerts...</strong>
            </div>
          ) : alertsError ? (
            <div
              className="patient-detail-placeholder"
              role="alert"
            >
              <Bell size={26} />
              <strong>Unable to load alerts</strong>
              <p>{alertsError}</p>

              <button
                type="button"
                className="patient-detail-link"
                onClick={loadPatientAlerts}
              >
                Retry
              </button>
            </div>
          ) : patientAlerts.length > 0 ? (
            <div className="patient-detail-activity-list">
              {patientAlerts.map((alert) => (
                <article
                  className="patient-detail-activity"
                  key={alert.id}
                >
                  <span className="patient-detail-activity-icon">
                    <Bell size={19} />
                  </span>

                  <div className="patient-detail-activity-copy">
                    <strong>{alert.title}</strong>

                    <p>{alert.message}</p>

                    <small>
                      {alert.alert_type || "General"} ·{" "}
                      {alert.is_read ? "Read" : "Unread"}
                    </small>
                  </div>

                  <time>
                    {alert.created_at
                      ? new Date(
                          alert.created_at
                        ).toLocaleDateString("en-IN")
                      : ""}
                  </time>
                </article>
              ))}
            </div>
          ) : (
            <div className="patient-detail-placeholder">
              <Bell size={26} />
              <strong>No alerts for this patient</strong>
              <p>New patient alerts will appear here.</p>
            </div>
          )}

          <button
            type="button"
            className="patient-detail-link"
            onClick={() => openPage("/dashboard/alerts")}
          >
            Open Alerts{" "}
            <ArrowLeft className="patient-detail-link-arrow" size={15} />
          </button>
        </section>

        {/* Caregiver Notes */}
        <section
          className="patient-detail-panel patient-detail-notes-panel"
          id="patient-notes"
        >
          <SectionHeading
            title="Caregiver Notes"
            subtitle="Care-related information for this patient."
          />

          <p className="patient-detail-care-note">
            {patientNotes}
          </p>

          <p className="patient-detail-disclaimer">
            Notes are loaded from the patient's saved backend profile.
          </p>
        </section>
      </div>

      {/* Memory Image Lightbox */}
      {selectedMemoryImage && (
        <div
          className="patient-memory-lightbox"
          onClick={() => setSelectedMemoryImage(null)}
          role="presentation"
        >
          <div
            className="patient-memory-lightbox-content"
            role="dialog"
            aria-modal="true"
            aria-label="Memory image preview"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="patient-memory-lightbox-close"
              onClick={() => setSelectedMemoryImage(null)}
              aria-label="Close image"
            >
              <X size={22} />
            </button>

            <img
              src={selectedMemoryImage}
              alt="Full memory"
              className="patient-memory-full-image"
            />
          </div>
        </div>
      )}
    </div>
  );
}
