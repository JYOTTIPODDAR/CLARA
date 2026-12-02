import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Heart,
  MessageCircle,
  MessagesSquare,
  Mic,
  Plus,
  Search,
  ShieldCheck,
  Users,
  TrendingUp,
  RefreshCw,
  CheckCircle2,
  Clock,
} from "lucide-react";

import api from "../../services/api";
import "./Dashboard.css";

function getInitials(name = "Patient") {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function formatAlertDate(dateValue) {
  if (!dateValue) return "Date unavailable";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isToday(dateValue) {
  if (!dateValue) return false;

  const date = new Date(dateValue);
  const today = new Date();

  return (
    !Number.isNaN(date.getTime()) &&
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

function StatCard({ icon: Icon, label, value, note, tone }) {
  return (
    <article className={`clara-stat-card tone-${tone}`}>
      <div className="clara-stat-icon">
        <Icon size={23} strokeWidth={2} />
      </div>

      <div className="clara-stat-copy">
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{note}</span>
      </div>
    </article>
  );
}

function PatientCard({ patient, onOpen }) {
  return (
    <button
      type="button"
      className="clara-patient-card"
      onClick={() => onOpen(patient.id)}
      aria-label={`View details for ${patient.name}`}
    >
      <div
        className={`clara-patient-avatar avatar-${
          getInitials(patient.name).charCodeAt(0) % 5
        }`}
      >
        {getInitials(patient.name)}
      </div>

      <div className="clara-patient-copy">
        <strong>{patient.name || "Unnamed Patient"}</strong>

        <span>
          {patient.age != null
            ? `${patient.age} years old`
            : "Age not added"}
        </span>

        <span className="clara-patient-status">
          <span className="clara-status-dot" />
          Profile saved
        </span>

        <small>ID: {patient.id}</small>
      </div>

      <ChevronRight className="clara-patient-arrow" size={20} />
    </button>
  );
}

function EmptyState({ title, description, action, onAction }) {
  return (
    <div className="clara-empty-state">
      <div className="clara-empty-icon">
        <Users size={25} />
      </div>

      <strong>{title}</strong>
      <p>{description}</p>

      {action && (
        <button
          type="button"
          className="clara-inline-action"
          onClick={onAction}
        >
          {action}
        </button>
      )}
    </div>
  );
}

function ActivityItem({ item }) {
  const Icon = item.Icon || Activity;

  return (
    <div className="clara-activity-item">
      <div className={`clara-activity-icon ${item.tone || "blue"}`}>
        <Icon size={19} />
      </div>

      <div className="clara-activity-copy">
        <strong>{item.title}</strong>
        <p>{item.description}</p>
        <small>{formatAlertDate(item.created_at)}</small>
      </div>
    </div>
  );
}

function getEmotionLabel(emotion) {
  if (!emotion) return "Unknown";

  return String(emotion)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [patientError, setPatientError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [patientFilter, setPatientFilter] = useState("all");

  const [alerts, setAlerts] = useState([]);
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [alertError, setAlertError] = useState("");

  const [moodRecords, setMoodRecords] = useState([]);
  const [loadingMood, setLoadingMood] = useState(true);
  const [moodError, setMoodError] = useState("");

  const [activities, setActivities] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(true);
  const [activityError, setActivityError] = useState("");

  const [conversations, setConversations] = useState([]);
  const [memories, setMemories] = useState([]);

  const caregiverName =
    localStorage.getItem("clara_user_name") || "Caregiver";

  // --------------------------------------------------
  // 1. LOAD PATIENTS
  // --------------------------------------------------

  const loadPatients = useCallback(async () => {
    const token = localStorage.getItem("clara_access_token");
    const role = localStorage.getItem("clara_user_role");
    const loggedIn =
      localStorage.getItem("clara_logged_in") === "true";

    if (!loggedIn || role !== "caregiver" || !token) {
      setPatients([]);
      setPatientError(
        "Please log in with your caregiver account to view patients."
      );
      setLoadingPatients(false);
      return;
    }

    setLoadingPatients(true);
    setPatientError("");

    try {
      const data = await api.get("/patients/");

      if (!Array.isArray(data)) {
        throw new Error("The server returned an unexpected patient list.");
      }

      setPatients(data);
    } catch (error) {
      setPatientError(
        error.message || "Unable to load patients from the server."
      );
      setPatients([]);
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  // --------------------------------------------------
  // 2. LOAD ALERTS
  // --------------------------------------------------

  const loadAlerts = useCallback(async () => {
    if (patients.length === 0) {
      setAlerts([]);
      setLoadingAlerts(false);
      setAlertError("");
      return;
    }

    setLoadingAlerts(true);
    setAlertError("");

    const results = await Promise.allSettled(
      patients.map(async (patient) => {
        const patientAlerts = await api.get(
          `/alerts/patient/${encodeURIComponent(patient.id)}`
        );

        if (!Array.isArray(patientAlerts)) {
          throw new Error("Unexpected alert response.");
        }

        return patientAlerts.map((alert) => ({
          ...alert,
          patient_name: patient.name || "Unnamed Patient",
        }));
      })
    );

    const successfulResults = results
      .filter((result) => result.status === "fulfilled")
      .flatMap((result) => result.value);

    const failedCount = results.filter(
      (result) => result.status === "rejected"
    ).length;

    const sortedAlerts = successfulResults.sort(
      (a, b) =>
        new Date(b.created_at || 0).getTime() -
        new Date(a.created_at || 0).getTime()
    );

    setAlerts(sortedAlerts);

    if (failedCount === patients.length) {
      setAlertError("Unable to load patient alerts.");
    } else if (failedCount > 0) {
      setAlertError("Some patient alerts could not be loaded.");
    }

    setLoadingAlerts(false);
  }, [patients]);

  useEffect(() => {
    if (!loadingPatients && !patientError) {
      loadAlerts();
    }
  }, [loadingPatients, patientError, loadAlerts]);

  // --------------------------------------------------
  // 3. LOAD MOOD ANALYTICS
  // --------------------------------------------------

  const loadMoodAnalytics = useCallback(async () => {
    if (patients.length === 0) {
      setMoodRecords([]);
      setLoadingMood(false);
      setMoodError("");
      return;
    }

    setLoadingMood(true);
    setMoodError("");

    const results = await Promise.allSettled(
      patients.map(async (patient) => {
        const data = await api.get(
          `/patients/${encodeURIComponent(
            patient.id
          )}/emotion-analytics?days=30&period=daily`
        );

        return {
          patient,
          data,
        };
      })
    );

    const successfulResults = results
      .filter((result) => result.status === "fulfilled")
      .map((result) => result.value);

    const failedCount = results.filter(
      (result) => result.status === "rejected"
    ).length;

    const combinedRecords = successfulResults.flatMap(
      ({ patient, data }) => {
        const history = Array.isArray(data?.history)
          ? data.history
          : [];

        return history.map((record) => ({
          ...record,
          patient_id: patient.id,
          patient_name: patient.name || "Unnamed Patient",
        }));
      }
    );

    combinedRecords.sort(
      (a, b) =>
        new Date(b.created_at || 0).getTime() -
        new Date(a.created_at || 0).getTime()
    );

    setMoodRecords(combinedRecords);

    if (failedCount === patients.length) {
      setMoodError("Unable to load mood analytics.");
    } else if (failedCount > 0) {
      setMoodError("Some patient mood records could not be loaded.");
    }

    setLoadingMood(false);
  }, [patients]);

  useEffect(() => {
    if (!loadingPatients && !patientError) {
      loadMoodAnalytics();
    }
  }, [loadingPatients, patientError, loadMoodAnalytics]);

  // --------------------------------------------------
  // 4. LOAD DAILY ACTIVITIES, CONVERSATIONS AND MEMORIES
  // --------------------------------------------------

  const loadPatientActivity = useCallback(async () => {
    if (patients.length === 0) {
      setActivities([]);
      setConversations([]);
      setMemories([]);
      setLoadingActivities(false);
      setActivityError("");
      return;
    }

    setLoadingActivities(true);
    setActivityError("");

    const results = await Promise.allSettled(
      patients.map(async (patient) => {
        const [scheduleResult, conversationResult, memoryResult] =
          await Promise.allSettled([
            api.get(
              `/patients/${encodeURIComponent(patient.id)}/schedule`
            ),
            api.get(
              `/patients/${encodeURIComponent(patient.id)}/conversations`
            ),
            api.get(
              `/patients/${encodeURIComponent(patient.id)}/memories`
            ),
          ]);

        return {
          patient,
          schedules:
            scheduleResult.status === "fulfilled" &&
            Array.isArray(scheduleResult.value)
              ? scheduleResult.value
              : [],
          conversations:
            conversationResult.status === "fulfilled" &&
            Array.isArray(conversationResult.value)
              ? conversationResult.value
              : [],
          memories:
            memoryResult.status === "fulfilled" &&
            Array.isArray(memoryResult.value)
              ? memoryResult.value
              : [],
          scheduleFailed: scheduleResult.status === "rejected",
          conversationFailed:
            conversationResult.status === "rejected",
          memoryFailed: memoryResult.status === "rejected",
        };
      })
    );

    const successfulResults = results
      .filter((result) => result.status === "fulfilled")
      .map((result) => result.value);

    const failedCount = results.filter(
      (result) => result.status === "rejected"
    ).length;

    const combinedActivities = successfulResults.flatMap(
      ({ patient, schedules }) =>
        schedules.map((activity) => ({
          ...activity,
          patient_id: patient.id,
          patient_name: patient.name || "Unnamed Patient",
        }))
    );

    const combinedConversations = successfulResults.flatMap(
      ({ patient, conversations }) =>
        conversations.map((conversation) => ({
          ...conversation,
          patient_id: patient.id,
          patient_name: patient.name || "Unnamed Patient",
        }))
    );

    const combinedMemories = successfulResults.flatMap(
      ({ patient, memories }) =>
        memories.map((memory) => ({
          ...memory,
          patient_id: patient.id,
          patient_name: patient.name || "Unnamed Patient",
        }))
    );

    setActivities(combinedActivities);
    setConversations(combinedConversations);
    setMemories(combinedMemories);

    if (failedCount === patients.length) {
      setActivityError("Unable to load patient activity data.");
    } else if (failedCount > 0) {
      setActivityError("Some patient activity data could not be loaded.");
    }

    setLoadingActivities(false);
  }, [patients]);

  useEffect(() => {
    if (!loadingPatients && !patientError) {
      loadPatientActivity();
    }
  }, [loadingPatients, patientError, loadPatientActivity]);

  // --------------------------------------------------
  // 5. FILTERED PATIENTS
  // --------------------------------------------------

  const filteredPatients = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return patients.filter((patient) => {
      const name = (patient.name || "").toLowerCase();
      const id = String(patient.id || "").toLowerCase();
      const email = (patient.email || "").toLowerCase();

      const matchesSearch =
        !query ||
        name.includes(query) ||
        id.includes(query) ||
        email.includes(query);

      const matchesFilter = patientFilter === "all";

      return matchesSearch && matchesFilter;
    });
  }, [patients, searchTerm, patientFilter]);

  // --------------------------------------------------
  // 6. OVERALL DASHBOARD STATISTICS
  // --------------------------------------------------

  const unreadAlerts = useMemo(
    () => alerts.filter((alert) => !alert.is_read),
    [alerts]
  );

  const recentAlerts = useMemo(
    () => alerts.slice(0, 3),
    [alerts]
  );

  const todayActivities = useMemo(
    () =>
      activities.filter((activity) =>
        isToday(activity.activity_date || activity.date)
      ),
    [activities]
  );

  const completedActivities = useMemo(
    () => todayActivities.filter((activity) => activity.completed),
    [todayActivities]
  );

  const pendingActivities =
    todayActivities.length - completedActivities.length;

  const latestMood = moodRecords.length
    ? moodRecords[0].emotion
    : null;

  const moodDistribution = useMemo(() => {
    const distribution = {};

    moodRecords.forEach((record) => {
      const emotion = record.emotion || "unknown";
      distribution[emotion] = (distribution[emotion] || 0) + 1;
    });

    return Object.entries(distribution)
      .map(([emotion, count]) => ({
        emotion,
        count,
        percentage:
          moodRecords.length > 0
            ? Math.round((count / moodRecords.length) * 100)
            : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [moodRecords]);

  // --------------------------------------------------
  // 7. RECENT ACTIVITY TIMELINE
  // --------------------------------------------------

  const recentActivity = useMemo(() => {
    const conversationItems = conversations.map((conversation) => ({
      id: `conversation-${conversation.id}`,
      title: "CLARA Conversation",
      description: `${conversation.patient_name}: ${
        conversation.role === "user"
          ? "Patient message recorded"
          : "CLARA response recorded"
      }`,
      created_at: conversation.created_at,
      Icon: MessageCircle,
      tone: "blue",
    }));

    const moodItems = moodRecords.map((record) => ({
      id: `mood-${record.id}`,
      title: `Mood recorded: ${getEmotionLabel(record.emotion)}`,
      description: `${record.patient_name} · Emotion insight recorded`,
      created_at: record.created_at,
      Icon: Heart,
      tone: "green",
    }));

    const alertItems = alerts.map((alert) => ({
      id: `alert-${alert.id}`,
      title: alert.title || "Patient Alert",
      description: `${alert.patient_name}: ${alert.message || "Alert created"}`,
      created_at: alert.created_at,
      Icon: Bell,
      tone: "violet",
    }));

    const activityItems = activities.map((activity) => ({
      id: `activity-${activity.id}`,
      title: activity.completed
        ? "Activity completed"
        : "Scheduled activity",
      description: `${activity.patient_name}: ${activity.title || "Activity"}`,
      created_at: activity.created_at || activity.activity_date,
      Icon: activity.completed ? CheckCircle2 : CalendarDays,
      tone: activity.completed ? "green" : "blue",
    }));

    const memoryItems = memories.map((memory) => ({
      id: `memory-${memory.id}`,
      title: "Patient memory saved",
      description: `${memory.patient_name}: ${
        memory.title || memory.content || "A memory was added"
      }`,
      created_at: memory.created_at,
      Icon: Heart,
      tone: "violet",
    }));

    return [
      ...conversationItems,
      ...moodItems,
      ...alertItems,
      ...activityItems,
      ...memoryItems,
    ]
      .filter((item) => item.created_at)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      )
      .slice(0, 8);
  }, [conversations, moodRecords, alerts, activities, memories]);

  // --------------------------------------------------
  // 8. NAVIGATION
  // --------------------------------------------------

  function openPatient(patientId) {
    navigate(`/dashboard/patient/${encodeURIComponent(patientId)}`);
  }

  function openPatientList() {
    navigate("/dashboard/patient");
  }

  function openAlerts() {
    navigate("/dashboard/alerts");
  }

  function openConversations() {
    navigate("/dashboard/conversations");
  }

  function openVoiceAssistant() {
    navigate("/dashboard/voice");
  }

  function openMemory() {
    navigate("/dashboard/memory");
  }

  // NEW: DAILY REPORTS NAVIGATION
  function openDailyReports() {
    navigate("/dashboard/daily-reports");
  }

  // --------------------------------------------------
  // 9. REFRESH ALL DASHBOARD DATA
  // --------------------------------------------------

  async function refreshDashboard() {
    await loadPatients();
  }

  // --------------------------------------------------
  // 10. UI
  // --------------------------------------------------

  return (
    <main className="clara-dashboard">
      <section className="clara-welcome-banner">
        <div className="clara-welcome-copy">
          <span className="clara-eyebrow">CAREGIVER OVERVIEW</span>

          <h1>
            Good to see you again, {caregiverName}! <span>👋</span>
          </h1>

          <p>
            Here's an overview of your patients and their care workspace.
          </p>

          <div className="clara-welcome-trust">
            <ShieldCheck size={16} />
            A little care can make a meaningful difference.
          </div>
        </div>

        <div className="clara-welcome-art" aria-hidden="true">
          <div className="clara-art-orbit orbit-one" />
          <div className="clara-art-orbit orbit-two" />

          <div className="clara-art-heart">
            <Heart size={43} strokeWidth={1.5} />
          </div>

          <div className="clara-art-sparkle sparkle-one">✦</div>
          <div className="clara-art-sparkle sparkle-two">✧</div>

          <p>
            Care with
            <br />
            kindness.
          </p>
        </div>
      </section>

      {/* OVERALL PATIENT OVERVIEW */}

      <section className="clara-stats-grid" aria-label="Care overview">
        <StatCard
          icon={Users}
          label="Total Patients"
          value={loadingPatients ? "…" : patients.length}
          note={
            patientError
              ? "Could not load patient data"
              : "Patients saved in your account"
          }
          tone="blue"
        />

        <StatCard
          icon={Heart}
          label="Mood Insights"
          value={
            loadingMood
              ? "…"
              : moodError
                ? "!"
                : moodRecords.length
          }
          note={
            moodError
              ? "Unable to load mood records"
              : loadingMood
                ? "Loading mood records..."
                : `${patients.length} patient profiles monitored`
          }
          tone="green"
        />

        <StatCard
          icon={Bell}
          label="Alerts to Review"
          value={
            loadingAlerts
              ? "…"
              : alertError && alerts.length === 0
                ? "!"
                : unreadAlerts.length
          }
          note={
            alertError
              ? "Some alert data unavailable"
              : loadingAlerts
                ? "Loading alerts..."
                : unreadAlerts.length > 0
                  ? "Require your attention"
                  : "All caught up"
          }
          tone="rose"
        />

        <StatCard
          icon={TrendingUp}
          label="Daily Activity"
          value={loadingActivities ? "…" : completedActivities.length}
          note={
            activityError
              ? "Some activity data unavailable"
              : loadingActivities
                ? "Loading activities..."
                : `${pendingActivities} pending · ${todayActivities.length} scheduled today`
          }
          tone="violet"
        />
      </section>

      <section className="clara-dashboard-grid">
        <div className="clara-main-column">
          {/* PATIENT MANAGEMENT */}

          <section className="clara-panel clara-patients-panel">
            <div className="clara-panel-heading">
              <div>
                <span className="clara-section-kicker">
                  CARE MANAGEMENT
                </span>

                <h2>Your Patients</h2>

                <p>
                  Choose a patient to open their individual care profile.
                </p>
              </div>

              <button
                type="button"
                className="clara-text-button"
                onClick={openPatientList}
              >
                View all <ArrowUpRight size={16} />
              </button>
            </div>

            <div className="clara-patient-tools">
              <label className="clara-patient-search">
                <Search size={18} />

                <input
                  type="search"
                  placeholder="Search patients by name or ID..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  aria-label="Search patients by name or ID"
                />
              </label>

              <label className="clara-patient-filter">
                <Users size={16} />

                <select
                  value={patientFilter}
                  onChange={(event) =>
                    setPatientFilter(event.target.value)
                  }
                  aria-label="Filter patients"
                >
                  <option value="all">All Patients</option>
                </select>

                <ChevronDown size={15} />
              </label>

              <button
                type="button"
                className="clara-icon-link"
                onClick={refreshDashboard}
                disabled={loadingPatients}
                title="Refresh dashboard"
                aria-label="Refresh dashboard"
              >
                <RefreshCw size={17} />
              </button>
            </div>

            {patientError && (
              <div className="patient-form-error" role="alert">
                {patientError}
              </div>
            )}

            {loadingPatients ? (
              <EmptyState
                title="Loading patients..."
                description="Fetching patient records from the CLARA server."
              />
            ) : patientError ? (
              <EmptyState
                title="Patient data unavailable"
                description="Check that the backend is running and your caregiver session is valid. You can retry the request."
                action="Retry"
                onAction={loadPatients}
              />
            ) : filteredPatients.length > 0 ? (
              <div className="clara-patient-grid">
                {filteredPatients.map((patient) => (
                  <PatientCard
                    key={patient.id}
                    patient={patient}
                    onOpen={openPatient}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title={
                  searchTerm
                    ? "No patients found"
                    : "No patients added yet"
                }
                description={
                  searchTerm
                    ? "Try another name, email, or patient ID."
                    : "Add your first patient through Patient Profile to see them here."
                }
                action={searchTerm ? "Clear search" : "Add a patient"}
                onAction={
                  searchTerm
                    ? () => setSearchTerm("")
                    : openPatientList
                }
              />
            )}

            <button
              type="button"
              className="clara-add-patient-button"
              onClick={openPatientList}
            >
              <Plus size={18} />
              Add or Manage Patients
            </button>

            <p className="clara-data-note">
              Patient records are loaded from the CLARA backend.
            </p>
          </section>

          {/* RECENT ACTIVITY TIMELINE */}

          <section className="clara-panel">
            <div className="clara-panel-heading">
              <div>
                <span className="clara-section-kicker">
                  CARE TIMELINE
                </span>

                <h2>Recent Activity</h2>

                <p>
                  Latest recorded activity across your patient profiles.
                </p>
              </div>

              <Activity size={21} className="clara-heading-icon" />
            </div>

            {loadingActivities || loadingMood || loadingAlerts ? (
              <div className="clara-alert-placeholder">
                <RefreshCw size={20} />
                <div>
                  <strong>Loading recent activity...</strong>
                  <p>Collecting records from your patient profiles.</p>
                </div>
              </div>
            ) : recentActivity.length > 0 ? (
              <div
                className="clara-activity-list"
                style={{
                  maxHeight: "430px",
                  overflowY: "auto",
                  overflowX: "hidden",
                  paddingRight: "8px",
                }}
              >
                {recentActivity.map((item) => (
                  <ActivityItem key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No recent activity"
                description="Conversation, mood, alert and activity records will appear here when available."
              />
            )}
          </section>
        </div>

        <aside className="clara-side-column">
          {/* QUICK ACTIONS */}

          <section className="clara-panel clara-quick-actions">
            <div className="clara-panel-heading compact">
              <div>
                <span className="clara-section-kicker">SHORTCUTS</span>
                <h2>Quick Actions</h2>
              </div>
            </div>

            <div className="clara-quick-action-grid">
              <button
                type="button"
                className="clara-quick-action action-purple"
                onClick={openPatientList}
              >
                <span>
                  <Plus size={19} />
                </span>
                <strong>Add Patient</strong>
              </button>

              <button
                type="button"
                className="clara-quick-action action-rose"
                onClick={openAlerts}
              >
                <span>
                  <Bell size={19} />
                </span>
                <strong>View Alerts</strong>
              </button>

              <button
                type="button"
                className="clara-quick-action action-blue"
                onClick={openConversations}
              >
                <span>
                  <MessagesSquare size={19} />
                </span>
                <strong>Conversations</strong>
              </button>

              <button
                type="button"
                className="clara-quick-action action-green"
                onClick={openVoiceAssistant}
              >
                <span>
                  <Mic size={19} />
                </span>
                <strong>Voice Assistant</strong>
              </button>

              <button
                type="button"
                className="clara-quick-action action-violet"
                onClick={openMemory}
              >
                <span>
                  <Heart size={19} />
                </span>
                <strong>Memory Preferences</strong>
              </button>

              {/* NEW: DAILY REPORTS BUTTON */}
              <button
                type="button"
                className="clara-quick-action action-blue"
                onClick={openDailyReports}
              >
                <span>
                  <CalendarDays size={19} />
                </span>
                <strong>Daily Reports</strong>
              </button>
            </div>
          </section>

          {/* MOOD INSIGHTS */}

          <section className="clara-panel">
            <div className="clara-panel-heading compact">
              <div>
                <span className="clara-section-kicker">WELL-BEING</span>
                <h2>Patient Mood Insights</h2>
              </div>
            </div>

            {loadingMood ? (
              <div className="clara-chart-placeholder">
                <RefreshCw size={22} />
                <strong>Loading mood insights...</strong>
              </div>
            ) : moodError ? (
              <div className="clara-chart-placeholder">
                <AlertTriangle size={24} />
                <strong>Unable to load mood insights</strong>
                <p>{moodError}</p>
              </div>
            ) : moodDistribution.length > 0 ? (
              <div className="clara-chart-placeholder">
                <div className="clara-chart-symbol">
                  <Heart size={27} />
                </div>

                <strong>
                  {moodRecords.length} mood records
                </strong>

                <p>
                  Latest recorded mood:{" "}
                  {getEmotionLabel(latestMood)}
                </p>

                <div
                  style={{
                    width: "100%",
                    display: "grid",
                    gap: "12px",
                    marginTop: "12px",
                    textAlign: "left",
                  }}
                >
                  {moodDistribution.slice(0, 5).map((item) => (
                    <div key={item.emotion}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "10px",
                          marginBottom: "5px",
                          fontSize: "13px",
                        }}
                      >
                        <span>{getEmotionLabel(item.emotion)}</span>
                        <strong>{item.percentage}%</strong>
                      </div>

                      <div
                        style={{
                          height: "7px",
                          borderRadius: "10px",
                          background: "#eeeaf8",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${item.percentage}%`,
                            height: "100%",
                            borderRadius: "10px",
                            background: "#8b72d8",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <p style={{ marginTop: "12px" }}>
                  Based on recorded conversation emotion signals. These
                  are not clinical assessments.
                </p>
              </div>
            ) : (
              <div className="clara-chart-placeholder">
                <div className="clara-chart-symbol">
                  <Heart size={29} />
                </div>

                <strong>No mood records available</strong>

                <p>
                  Mood insights will appear after emotion records are
                  saved for your patients.
                </p>
              </div>
            )}
          </section>

          {/* DAILY ACTIVITY ANALYTICS */}

          <section className="clara-panel">
            <div className="clara-panel-heading compact">
              <div>
                <span className="clara-section-kicker">
                  DAILY PROGRESS
                </span>
                <h2>Daily Activity Stats</h2>
              </div>
            </div>

            {loadingActivities ? (
              <div className="clara-chart-placeholder">
                <RefreshCw size={22} />
                <strong>Loading activity stats...</strong>
              </div>
            ) : (
              <div className="clara-chart-placeholder">
                <div className="clara-chart-symbol">
                  <CalendarDays size={29} />
                </div>

                <strong>Today's Activities</strong>

                <p>
                  {activityError
                    ? "Some activity records could not be loaded."
                    : `${todayActivities.length} activities scheduled today`}
                </p>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "10px",
                    width: "100%",
                    marginTop: "12px",
                  }}
                >
                  <div
                    style={{
                      padding: "14px 8px",
                      borderRadius: "12px",
                      background: "#edf8f1",
                    }}
                  >
                    <CheckCircle2 size={20} />
                    <strong
                      style={{
                        display: "block",
                        fontSize: "22px",
                        marginTop: "5px",
                      }}
                    >
                      {completedActivities.length}
                    </strong>
                    <small>Completed</small>
                  </div>

                  <div
                    style={{
                      padding: "14px 8px",
                      borderRadius: "12px",
                      background: "#fff5e9",
                    }}
                  >
                    <Clock size={20} />
                    <strong
                      style={{
                        display: "block",
                        fontSize: "22px",
                        marginTop: "5px",
                      }}
                    >
                      {pendingActivities}
                    </strong>
                    <small>Pending</small>
                  </div>
                </div>

                {todayActivities.length > 0 && (
                  <div
                    style={{
                      width: "100%",
                      marginTop: "14px",
                      textAlign: "left",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "12px",
                        marginBottom: "6px",
                      }}
                    >
                      <span>Today's completion</span>
                      <strong>
                        {Math.round(
                          (completedActivities.length /
                            todayActivities.length) *
                            100
                        )}
                        %
                      </strong>
                    </div>

                    <div
                      style={{
                        width: "100%",
                        height: "8px",
                        background: "#eeeaf8",
                        borderRadius: "10px",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${
                            (completedActivities.length /
                              todayActivities.length) *
                            100
                          }%`,
                          height: "100%",
                          background: "#6eb88b",
                          borderRadius: "10px",
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* RECENT ALERTS */}

          <section className="clara-panel">
            <div className="clara-panel-heading compact">
              <div>
                <span className="clara-section-kicker">ATTENTION</span>
                <h2>Recent Alerts</h2>
              </div>

              <button
                type="button"
                className="clara-icon-link"
                onClick={openAlerts}
                aria-label="Open alerts"
              >
                <ChevronRight size={19} />
              </button>
            </div>

            {loadingAlerts ? (
              <div className="clara-alert-placeholder">
                <div className="clara-alert-placeholder-icon">
                  <RefreshCw size={20} />
                </div>

                <div>
                  <strong>Loading alerts...</strong>
                  <p>Fetching patient alerts from the CLARA backend.</p>
                </div>
              </div>
            ) : alertError && alerts.length === 0 ? (
              <div className="clara-alert-placeholder">
                <div className="clara-alert-placeholder-icon">
                  <AlertTriangle size={20} />
                </div>

                <div>
                  <strong>Unable to load alerts</strong>
                  <p>{alertError}</p>
                </div>
              </div>
            ) : recentAlerts.length > 0 ? (
              <div>
                {recentAlerts.map((alert) => (
                  <div
                    className="clara-alert-placeholder"
                    key={alert.id}
                    style={{ marginBottom: "10px" }}
                  >
                    <div className="clara-alert-placeholder-icon">
                      <Bell size={20} />
                    </div>

                    <div>
                      <strong>{alert.title}</strong>
                      <p>{alert.message}</p>
                      <p>Patient: {alert.patient_name}</p>

                      <p>
                        {formatAlertDate(alert.created_at)}
                        {" · "}
                        {alert.is_read ? "Read" : "Unread"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="clara-alert-placeholder">
                <div className="clara-alert-placeholder-icon">
                  <AlertTriangle size={20} />
                </div>

                <div>
                  <strong>No alerts yet</strong>
                  <p>
                    New alerts will appear here when CLARA detects
                    important patient concerns.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              className="clara-bottom-link"
              onClick={openAlerts}
            >
              Go to Alerts <ChevronRight size={16} />
            </button>
          </section>

          <section className="clara-support-card">
            <div className="clara-support-icon">
              <Heart size={22} />
            </div>

            <div>
              <strong>Every moment matters</strong>
              <p>Personalized care begins with understanding.</p>
            </div>
          </section>
        </aside>
      </section>

      <footer className="clara-dashboard-footer">
        <span>CLARA · Caregiver Workspace</span>

        <span>
          <CalendarDays size={14} /> Your care overview
        </span>
      </footer>
    </main>
  );
}