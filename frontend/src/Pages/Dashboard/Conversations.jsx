
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  MessageCircle,
  Heart,
  Bell,
  CalendarDays,
  UserRound,
  RefreshCw,
  ChevronRight,
  ShieldCheck,
  AlertTriangle,
  Smile,
  Frown,
  Meh,
  Brain,
  Clock,
} from "lucide-react";

import api from "../../services/api";
import "./Conversations.css";

function formatDate(value, includeTime = true) {
  if (!value) return "Date unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(includeTime
      ? { hour: "2-digit", minute: "2-digit" }
      : {}),
  });
}

// Safely extract readable text from string, array or object content.
function getMessageText(value) {
  if (value == null) return "";

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map(getMessageText).filter(Boolean).join(" ");
  }

  if (typeof value === "object") {
    const possibleKeys = [
      "text",
      "content",
      "message",
      "message_text",
      "value",
    ];

    for (const key of possibleKeys) {
      if (value[key] != null) {
        const text = getMessageText(value[key]);
        if (text) return text;
      }
    }
  }

  return "";
}

function getInitials(name = "Patient") {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function emotionLabel(emotion) {
  if (!emotion) return "Unknown";

  return String(emotion)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function emotionTone(emotion) {
  const value = String(emotion || "").toLowerCase();

  if (value.includes("distress") || value.includes("urgent")) {
    return "danger";
  }

  if (value.includes("confusion") || value.includes("sadness")) {
    return "warning";
  }

  if (value.includes("happy") || value.includes("positive")) {
    return "positive";
  }

  return "neutral";
}

function EmotionIcon({ emotion }) {
  const value = String(emotion || "").toLowerCase();

  if (value.includes("happy") || value.includes("positive")) {
    return <Smile size={18} />;
  }

  if (
    value.includes("distress") ||
    value.includes("sadness") ||
    value.includes("urgent")
  ) {
    return <Frown size={18} />;
  }

  return <Meh size={18} />;
}

function LoadingPanel({ message }) {
  return (
    <div className="conversation-loading">
      <RefreshCw size={22} className="conversation-spin" />
      <p>{message}</p>
    </div>
  );
}

function EmptyPanel({ title, description }) {
  return (
    <div className="conversation-empty">
      <MessageCircle size={30} />
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

export default function Conversations() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [conversationData, setConversationData] = useState({});
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const [moodData, setMoodData] = useState(null);
  const [patientAlerts, setPatientAlerts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);
  const [insightsLoading, setInsightsLoading] = useState(false);

  const [pageError, setPageError] = useState("");
  const [insightsError, setInsightsError] = useState("");

  const selectedPatient = useMemo(
    () =>
      patients.find(
        (patient) => String(patient.id) === String(selectedPatientId)
      ) || null,
    [patients, selectedPatientId]
  );

  const selectedConversations = useMemo(
    () => conversationData[String(selectedPatientId)] || [],
    [conversationData, selectedPatientId]
  );

  // Load caregiver's patients and their conversation histories.
  const loadConversations = useCallback(async () => {
    setLoading(true);
    setPageError("");

    try {
      const patientResponse = await api.get("/patients/");

      if (!Array.isArray(patientResponse)) {
        throw new Error("Unexpected patient list received from server.");
      }

      setPatients(patientResponse);

      const results = await Promise.allSettled(
        patientResponse.map(async (patient) => {
          const response = await api.get(
            `/patients/${encodeURIComponent(patient.id)}/conversations`
          );

          return {
            patientId: String(patient.id),
            conversations: Array.isArray(response) ? response : [],
          };
        })
      );

      const mapped = {};

      results.forEach((result) => {
        if (result.status === "fulfilled") {
          mapped[result.value.patientId] =
            result.value.conversations.sort(
              (a, b) =>
                new Date(a.created_at || 0).getTime() -
                new Date(b.created_at || 0).getTime()
            );
        }
      });

      setConversationData(mapped);

      const firstPatientWithChat = patientResponse.find(
        (patient) => (mapped[String(patient.id)] || []).length > 0
      );

      const firstPatient = firstPatientWithChat || patientResponse[0];

      setSelectedPatientId((current) => {
        const stillExists = patientResponse.some(
          (patient) => String(patient.id) === String(current)
        );

        return stillExists
          ? current
          : firstPatient
            ? String(firstPatient.id)
            : "";
      });

      if (
        results.length > 0 &&
        results.every((result) => result.status === "rejected")
      ) {
        setPageError("Unable to load conversation histories.");
      }
    } catch (error) {
      setPatients([]);
      setConversationData({});
      setPageError(
        error.message || "Unable to load conversations."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Load emotion insights and alerts for the selected patient.
  useEffect(() => {
    if (!selectedPatientId) {
      setMoodData(null);
      setPatientAlerts([]);
      return;
    }

    let cancelled = false;

    async function loadSelectedPatientInsights() {
      setInsightsLoading(true);
      setInsightsError("");

      const [moodResult, alertsResult] = await Promise.allSettled([
        api.get(
          `/patients/${encodeURIComponent(
            selectedPatientId
          )}/emotion-analytics?days=30&period=daily`
        ),
        api.get(
          `/alerts/patient/${encodeURIComponent(selectedPatientId)}`
        ),
      ]);

      if (cancelled) return;

      if (moodResult.status === "fulfilled") {
        setMoodData(moodResult.value);
      } else {
        setMoodData(null);
        setInsightsError("Mood insights could not be loaded.");
      }

      if (alertsResult.status === "fulfilled") {
        setPatientAlerts(
          Array.isArray(alertsResult.value)
            ? alertsResult.value.sort(
                (a, b) =>
                  new Date(b.created_at || 0).getTime() -
                  new Date(a.created_at || 0).getTime()
              )
            : []
        );
      } else {
        setPatientAlerts([]);
      }

      setInsightsLoading(false);
    }

    loadSelectedPatientInsights();

    return () => {
      cancelled = true;
    };
  }, [selectedPatientId]);

  const filteredPatients = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return patients
      .filter((patient) => {
        const patientChats =
          conversationData[String(patient.id)] || [];

        const lastMessage = getMessageText(
          patientChats.at(-1)?.content
        );

        return (
          !query ||
          (patient.name || "").toLowerCase().includes(query) ||
          String(patient.id).includes(query) ||
          lastMessage.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const aChats = conversationData[String(a.id)] || [];
        const bChats = conversationData[String(b.id)] || [];

        const aDate = new Date(
          aChats.at(-1)?.created_at || 0
        ).getTime();

        const bDate = new Date(
          bChats.at(-1)?.created_at || 0
        ).getTime();

        return bDate - aDate;
      });
  }, [patients, conversationData, searchTerm]);

  const emotionDistribution = useMemo(() => {
    const records = Array.isArray(moodData?.history)
      ? moodData.history
      : [];

    const counts = {};

    records.forEach((record) => {
      const emotion = record.emotion || "unknown";
      counts[emotion] = (counts[emotion] || 0) + 1;
    });

    const total = records.length;

    return Object.entries(counts)
      .map(([emotion, count]) => ({
        emotion,
        count,
        percentage: total
          ? Math.round((count / total) * 100)
          : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [moodData]);

  const recentEmotions = useMemo(() => {
    return [...(moodData?.history || [])]
      .sort(
        (a, b) =>
          new Date(b.created_at || 0).getTime() -
          new Date(a.created_at || 0).getTime()
      )
      .slice(0, 5);
  }, [moodData]);

  const recentAlerts = useMemo(
    () => patientAlerts.slice(0, 4),
    [patientAlerts]
  );

  const unreadAlerts = patientAlerts.filter(
    (alert) => !alert.is_read
  ).length;

  function openPatientProfile() {
    if (selectedPatientId) {
      navigate(`/dashboard/patient/${encodeURIComponent(selectedPatientId)}`);
    }
  }

  function selectPatient(patientId) {
    setSelectedPatientId(String(patientId));
  }

  return (
    <main className="conversation-page">
      <header className="conversation-page-header">
        <div>
          <span className="conversation-eyebrow">
            CAREGIVER WORKSPACE
          </span>

          <h1>Conversations</h1>

          <p>
            Review your patients' conversations with CLARA and
            understand their emotional well-being.
          </p>
        </div>

        <div className="conversation-header-actions">
          <button
            type="button"
            className="conversation-refresh-button"
            onClick={loadConversations}
            disabled={loading}
            title="Refresh conversations"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>
      </header>

      {pageError && (
        <div className="conversation-error" role="alert">
          <AlertTriangle size={18} />
          {pageError}
          <button type="button" onClick={loadConversations}>
            Retry
          </button>
        </div>
      )}

      <div className="conversation-workspace">
        {/* LEFT: PATIENT CONVERSATION LIST */}
        <section className="conversation-panel conversation-patient-panel">
          <div className="conversation-panel-heading">
            <div>
              <h2>Patient Conversations</h2>
              <p>
                {patients.length} patient
                {patients.length === 1 ? "" : "s"}
              </p>
            </div>

            <MessageCircle size={21} />
          </div>

          <label className="conversation-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search patients or messages..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>

          {loading ? (
            <LoadingPanel message="Loading patient conversations..." />
          ) : filteredPatients.length === 0 ? (
            <EmptyPanel
              title="No patients found"
              description="Add a patient or try a different search."
            />
          ) : (
            <div className="conversation-patient-list">
              {filteredPatients.map((patient) => {
                const chats =
                  conversationData[String(patient.id)] || [];

                const lastMessage = chats.at(-1);
                const active =
                  String(patient.id) === String(selectedPatientId);

                const lastEmotion =
                  moodData?.latest_emotion &&
                  String(patient.id) === String(selectedPatientId)
                    ? moodData.latest_emotion
                    : null;

                return (
                  <button
                    type="button"
                    key={patient.id}
                    className={`conversation-patient-item ${
                      active ? "active" : ""
                    }`}
                    onClick={() => selectPatient(patient.id)}
                  >
                    <span className="conversation-avatar">
                      {getInitials(patient.name)}
                    </span>

                    <span className="conversation-patient-details">
                      <span className="conversation-patient-name">
                        {patient.name || "Unnamed Patient"}
                      </span>

                      <span className="conversation-last-message">
                        {lastMessage
                          ? getMessageText(lastMessage.content) || "Message unavailable"
                          : "No conversations yet"}
                      </span>

                      <span className="conversation-patient-meta">
                        {lastMessage
                          ? formatDate(lastMessage.created_at)
                          : `Patient ID: ${patient.id}`}
                      </span>
                    </span>

                    <span className="conversation-patient-side">
                      {lastEmotion && (
                        <span
                          className={`conversation-emotion-badge ${emotionTone(
                            lastEmotion
                          )}`}
                        >
                          {emotionLabel(lastEmotion)}
                        </span>
                      )}

                      <ChevronRight size={17} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="conversation-privacy-note">
            <ShieldCheck size={17} />
            <span>Patient conversations are read-only here.</span>
          </div>
        </section>

        {/* CENTER: CHAT HISTORY */}
        <section className="conversation-panel conversation-chat-panel">
          {selectedPatient ? (
            <>
              <div className="conversation-chat-header">
                <div className="conversation-chat-patient">
                  <span className="conversation-avatar large">
                    {getInitials(selectedPatient.name)}
                  </span>

                  <div>
                    <h2>{selectedPatient.name}</h2>
                    <p>
                      Patient ID: {selectedPatient.id}
                      {selectedPatient.age != null &&
                        ` · Age: ${selectedPatient.age} years`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className="conversation-profile-button"
                  onClick={openPatientProfile}
                >
                  <UserRound size={16} />
                  View Profile
                </button>
              </div>

              <div className="conversation-history-heading">
                <CalendarDays size={15} />
                <span>Conversation History</span>
                <span className="conversation-message-count">
                  {selectedConversations.length} messages
                </span>
              </div>

              {chatLoading ? (
                <LoadingPanel message="Loading chat history..." />
              ) : selectedConversations.length === 0 ? (
                <EmptyPanel
                  title="No conversations yet"
                  description="This patient has not started a conversation with CLARA yet."
                />
              ) : (
                <div className="conversation-messages">
                  {selectedConversations.map((message, index) => {
                    const isPatient =
                      String(message.role || "").toLowerCase() === "user" ||
                      String(message.role || "").toLowerCase() === "patient";

                    return (
                      <article
                        key={message.id || `${message.created_at}-${index}`}
                        className={`conversation-message-row ${
                          isPatient ? "patient-message" : "clara-message"
                        }`}
                      >
                        {!isPatient && (
                          <span className="conversation-message-avatar clara-avatar">
                            <Heart size={17} />
                          </span>
                        )}

                        <div className="conversation-message-content">
                          <span className="conversation-message-author">
                            {isPatient ? selectedPatient.name : "CLARA"}
                          </span>

                          <div className="conversation-message-bubble">
                            {getMessageText(message.content) || "Message unavailable"}
                          </div>

                          <time>
                            {formatDate(message.created_at)}
                          </time>
                        </div>

                        {isPatient && (
                          <span className="conversation-message-avatar patient-avatar">
                            {getInitials(selectedPatient.name)}
                          </span>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              <div className="conversation-readonly-notice">
                <ShieldCheck size={17} />
                <span>
                  These are the patient's original conversations with
                  CLARA. Caregivers cannot send messages from this page.
                </span>
              </div>
            </>
          ) : (
            <EmptyPanel
              title="Select a patient"
              description="Choose a patient to view their conversation history."
            />
          )}
        </section>

        {/* RIGHT: EMOTION INSIGHTS AND ALERTS */}
        <aside className="conversation-insights-column">
          <section className="conversation-panel conversation-insights-panel">
            <div className="conversation-panel-heading">
              <div className="conversation-heading-title">
                <span className="conversation-heading-icon">
                  <Brain size={19} />
                </span>

                <div>
                  <h2>Emotion Insights</h2>
                  <p>Last 30 days</p>
                </div>
              </div>
            </div>

            {insightsLoading ? (
              <LoadingPanel message="Loading emotion insights..." />
            ) : insightsError ? (
              <div className="conversation-insights-error">
                <AlertTriangle size={19} />
                <p>{insightsError}</p>
              </div>
            ) : emotionDistribution.length > 0 ? (
              <>
                <div className="conversation-mood-summary">
                  <strong>
                    {moodData?.total_records ?? moodData?.history?.length ?? 0}
                  </strong>
                  <span>Recorded mood entries</span>
                </div>

                <div className="conversation-emotion-bars">
                  {emotionDistribution.slice(0, 6).map((item) => (
                    <div
                      className="conversation-emotion-item"
                      key={item.emotion}
                    >
                      <div className="conversation-emotion-label">
                        <span>{emotionLabel(item.emotion)}</span>
                        <strong>{item.percentage}%</strong>
                      </div>

                      <div className="conversation-progress-track">
                        <div
                          className={`conversation-progress-fill ${emotionTone(
                            item.emotion
                          )}`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <EmptyPanel
                title="No mood records"
                description="Emotion insights will appear when CLARA records conversation signals."
              />
            )}

            <div className="conversation-subheading">
              <h3>Recent Emotions</h3>
            </div>

            {recentEmotions.length > 0 ? (
              <div className="conversation-recent-emotions">
                {recentEmotions.map((record, index) => (
                  <div
                    className="conversation-recent-emotion"
                    key={record.id || `${record.created_at}-${index}`}
                  >
                    <span
                      className={`conversation-emotion-icon ${emotionTone(
                        record.emotion
                      )}`}
                    >
                      <EmotionIcon emotion={record.emotion} />
                    </span>

                    <div>
                      <strong>
                        {emotionLabel(record.emotion)}
                      </strong>
                      <small>{formatDate(record.created_at)}</small>
                    </div>

                    <span
                      className={`conversation-emotion-badge ${emotionTone(
                        record.emotion
                      )}`}
                    >
                      {emotionTone(record.emotion) === "danger"
                        ? "High concern"
                        : emotionTone(record.emotion) === "warning"
                          ? "Monitor"
                          : "Recorded"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="conversation-muted">
                No recent emotion records available.
              </p>
            )}

            <p className="conversation-disclaimer">
              Emotion signals are informational and are not clinical
              assessments.
            </p>
          </section>

          <section className="conversation-panel conversation-related-alerts">
            <div className="conversation-panel-heading">
              <div className="conversation-heading-title">
                <span className="conversation-heading-icon alert-icon">
                  <Bell size={18} />
                </span>

                <div>
                  <h2>Related Alerts</h2>
                  <p>
                    {unreadAlerts} unread alert
                    {unreadAlerts === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="conversation-view-all"
                onClick={() => navigate("/dashboard/alerts")}
              >
                View All
              </button>
            </div>

            {recentAlerts.length > 0 ? (
              <div className="conversation-alert-list">
                {recentAlerts.map((alert) => (
                  <article
                    className={`conversation-alert-item ${
                      alert.is_read ? "" : "unread"
                    }`}
                    key={alert.id}
                  >
                    <span className="conversation-alert-icon">
                      <Bell size={17} />
                    </span>

                    <div>
                      <strong>{alert.title}</strong>
                      <p>{alert.message}</p>
                      <small>{formatDate(alert.created_at)}</small>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyPanel
                title="No related alerts"
                description="Alerts for this patient will appear here."
              />
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
