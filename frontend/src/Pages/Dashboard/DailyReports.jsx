
import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import "./DailyReports.css";

const getToday = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const normalizePatients = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.patients)) return response.patients;
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const formatLabel = (value) =>
  String(value || "Other")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

function StatCard({ title, value, description, icon }) {
  return (
    <div className="daily-report-stat-card">
      <div className="daily-report-stat-icon">{icon}</div>
      <div>
        <p className="daily-report-stat-title">{title}</p>
        <h2>{value ?? 0}</h2>
        <span>{description}</span>
      </div>
    </div>
  );
}

function SummarySection({ title, children }) {
  return (
    <section className="daily-report-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function EmptyState({ message }) {
  return <p className="daily-report-empty">{message}</p>;
}

export default function DailyReports() {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState("");
  const [selectedDate, setSelectedDate] = useState(getToday());

  const [report, setReport] = useState(null);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadPatients = async () => {
      try {
        setLoadingPatients(true);
        const response = await api.get("/patients/");
        const patientList = normalizePatients(response);

        if (!active) return;

        setPatients(patientList);

        if (patientList.length > 0) {
          setSelectedPatient(String(patientList[0].id));
        }
      } catch (err) {
        if (active) {
          setError(
            err?.response?.data?.detail || "Unable to load patients."
          );
        }
      } finally {
        if (active) setLoadingPatients(false);
      }
    };

    loadPatients();

    return () => {
      active = false;
    };
  }, []);

  const loadReport = useCallback(async () => {
    if (!selectedPatient || !selectedDate) {
      setReport(null);
      return;
    }

    try {
      setLoadingReport(true);
      setError("");

      const response = await api.get(
        `/patients/${selectedPatient}/daily-report?report_date=${selectedDate}`
      );

      setReport(response);
    } catch (err) {
      setReport(null);
      setError(
        err?.response?.data?.detail ||
          "Unable to load the daily report. Please try again."
      );
    } finally {
      setLoadingReport(false);
    }
  }, [selectedPatient, selectedDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const activity = report?.activity || {};
  const schedules = report?.schedules || {};
  const memories = report?.memories || {};
  const alerts = report?.alerts || {};
  const emotions = report?.emotions || {};

  const emotionDistribution = emotions.distribution || [];
  const memoryCategories = Object.entries(memories.categories || {});
  const alertTypes = Object.entries(alerts.types || {});

  const selectedPatientName =
    report?.patient?.name ||
    patients.find((patient) => String(patient.id) === selectedPatient)?.name ||
    "Patient";

  return (
    <div className="daily-reports-page">
      <div className="daily-reports-header">
        <div>
          <span className="daily-reports-eyebrow">CAREGIVER DASHBOARD</span>
          <h1>Daily Reports</h1>
          <p>
            Review patient activity, daily progress and wellbeing.
          </p>
        </div>
      </div>

      <div className="daily-reports-filters">
        <div className="daily-report-filter">
          <label htmlFor="report-patient">Select Patient</label>

          <select
            id="report-patient"
            value={selectedPatient}
            onChange={(event) => setSelectedPatient(event.target.value)}
            disabled={loadingPatients || patients.length === 0}
          >
            {patients.length === 0 && (
              <option value="">No patients available</option>
            )}

            {patients.map((patient) => (
              <option key={patient.id} value={String(patient.id)}>
                {patient.name}
              </option>
            ))}
          </select>
        </div>

        <div className="daily-report-filter">
          <label htmlFor="report-date">Report Date</label>

          <input
            id="report-date"
            type="date"
            value={selectedDate}
            max={getToday()}
            onChange={(event) => setSelectedDate(event.target.value)}
          />
        </div>

        <button
          type="button"
          className="daily-report-refresh"
          onClick={loadReport}
          disabled={loadingReport || !selectedPatient}
        >
          {loadingReport ? "Loading..." : "Refresh Report"}
        </button>
      </div>

      {error && <div className="daily-report-error">{error}</div>}

      {loadingPatients ? (
        <EmptyState message="Loading patient information..." />
      ) : patients.length === 0 ? (
        <EmptyState message="No patients found. Add a patient to view daily reports." />
      ) : loadingReport ? (
        <EmptyState message="Preparing the daily report..." />
      ) : report ? (
        <>
          <div className="daily-report-welcome">
            <div>
              <span>DAILY SUMMARY</span>
              <h2>{selectedPatientName}'s Report</h2>
              <p>
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                  "en-IN",
                  {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }
                )}
              </p>
            </div>
            <div className="daily-report-date-icon">📅</div>
          </div>

          <div className="daily-report-stats-grid">
            <StatCard
              title="Total Messages"
              value={activity.total_messages}
              description={`${activity.unique_sessions || 0} conversation sessions`}
              icon="💬"
            />

            <StatCard
              title="Completed Activities"
              value={schedules.completed}
              description={`${schedules.pending || 0} activities pending`}
              icon="✓"
            />

            <StatCard
              title="Memories Added"
              value={memories.total_added}
              description="New memories recorded"
              icon="🧠"
            />

            <StatCard
              title="Total Alerts"
              value={alerts.total}
              description={`${alerts.unread || 0} unread alerts`}
              icon="🔔"
            />
          </div>

          <div className="daily-report-content-grid">
            <SummarySection title="Conversation Activity">
              <div className="daily-report-detail-row">
                <span>Patient messages</span>
                <strong>{activity.patient_messages || 0}</strong>
              </div>
              <div className="daily-report-detail-row">
                <span>CLARA responses</span>
                <strong>{activity.clara_responses || 0}</strong>
              </div>
              <div className="daily-report-detail-row">
                <span>Conversation sessions</span>
                <strong>{activity.unique_sessions || 0}</strong>
              </div>
            </SummarySection>

            <SummarySection title="Daily Schedule">
              <div className="daily-report-detail-row">
                <span>Total activities</span>
                <strong>{schedules.total || 0}</strong>
              </div>
              <div className="daily-report-detail-row">
                <span>Completed</span>
                <strong>{schedules.completed || 0}</strong>
              </div>
              <div className="daily-report-detail-row">
                <span>Pending</span>
                <strong>{schedules.pending || 0}</strong>
              </div>
            </SummarySection>

            <SummarySection title="Memory Activity">
              <div className="daily-report-detail-row">
                <span>Total memories added</span>
                <strong>{memories.total_added || 0}</strong>
              </div>

              {memoryCategories.length > 0 ? (
                memoryCategories.map(([category, count]) => (
                  <div className="daily-report-detail-row" key={category}>
                    <span>{formatLabel(category)}</span>
                    <strong>{count}</strong>
                  </div>
                ))
              ) : (
                <EmptyState message="No memories added on this date." />
              )}
            </SummarySection>

            <SummarySection title="Alert Summary">
              <div className="daily-report-detail-row">
                <span>Read alerts</span>
                <strong>{alerts.read || 0}</strong>
              </div>
              <div className="daily-report-detail-row">
                <span>Unread alerts</span>
                <strong>{alerts.unread || 0}</strong>
              </div>

              {alertTypes.map(([type, count]) => (
                <div className="daily-report-detail-row" key={type}>
                  <span>{formatLabel(type)}</span>
                  <strong>{count}</strong>
                </div>
              ))}

              {alertTypes.length === 0 && (
                <EmptyState message="No alerts recorded on this date." />
              )}
            </SummarySection>
          </div>

          <SummarySection title="Mood & Emotion Summary">
            <div className="daily-report-emotion-total">
              <strong>{emotions.total_records || 0}</strong>
              <span>Emotion records for this day</span>
            </div>

            {emotionDistribution.length > 0 ? (
              <div className="daily-report-emotion-list">
                {emotionDistribution.map((item) => (
                  <div
                    className="daily-report-emotion-item"
                    key={item.emotion}
                  >
                    <div className="daily-report-emotion-label">
                      <span>{formatLabel(item.emotion)}</span>
                      <strong>
                        {item.count} ({item.percentage}%)
                      </strong>
                    </div>

                    <div className="daily-report-progress">
                      <div
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, Number(item.percentage) || 0)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState message="No emotion records available for this date." />
            )}
          </SummarySection>
        </>
      ) : (
        <EmptyState message="Select a patient and date to view the report." />
      )}
    </div>
  );
}
