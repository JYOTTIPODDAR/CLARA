
import { useEffect, useState } from "react";
import { api } from "../../services/api";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export default function MemoryPreferences() {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState("");
  const [reports, setReports] = useState([]);

  const [title, setTitle] = useState("");
  const [reportDate, setReportDate] = useState(
    new Date().toLocaleDateString("en-CA")
  );
  const [doctorNotes, setDoctorNotes] = useState("");
  const [file, setFile] = useState(null);

  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingReports, setLoadingReports] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadPatients = async () => {
      try {
        const data = await api.get("/patients/");
        setPatients(data || []);

        if (data?.length > 0) {
          setSelectedPatient(String(data[0].id));
        }
      } catch (err) {
        setError(err.message || "Unable to load patients.");
      } finally {
        setLoadingPatients(false);
      }
    };

    loadPatients();
  }, []);

  const loadReports = async () => {
    if (!selectedPatient) {
      setReports([]);
      return;
    }

    setLoadingReports(true);
    setError("");

    try {
      const data = await api.get(
        `/patients/${selectedPatient}/medical-reports`
      );
      setReports(data || []);
    } catch (err) {
      setError(err.message || "Unable to load medical reports.");
    } finally {
      setLoadingReports(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [selectedPatient]);

  const handleUpload = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!selectedPatient) {
      setError("Please select a patient.");
      return;
    }

    if (!title.trim() || !reportDate || !file) {
      setError("Please fill in the title, date and select a report file.");
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only PDF, JPG, JPEG and PNG files are allowed.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must not exceed 10 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("report_date", reportDate);
    formData.append("doctor_notes", doctorNotes);
    formData.append("file", file);

    setUploading(true);

    try {
      await api.upload(
        `/patients/${selectedPatient}/medical-reports`,
        formData
      );

      setMessage("Medical report uploaded successfully!");
      setTitle("");
      setReportDate(new Date().toLocaleDateString("en-CA"));
      setDoctorNotes("");
      setFile(null);

      const fileInput = document.getElementById("medical-report-file");
      if (fileInput) fileInput.value = "";

      await loadReports();
    } catch (err) {
      setError(err.message || "Failed to upload medical report.");
    } finally {
      setUploading(false);
    }
  };

  const openReport = async (report) => {
    setError("");

    try {
      const token = localStorage.getItem("clara_access_token");

      const response = await fetch(
        `${API_BASE_URL}/medical-reports/${report.id}/download`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Unable to open this medical report.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const newWindow = window.open(url, "_blank");

      if (!newWindow) {
        const link = document.createElement("a");
        link.href = url;
        link.download = report.file_name;
        link.click();
      }

      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setError(err.message || "Unable to open report.");
    }
  };

  const deleteReport = async (report) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${report.title}"?`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      await api.delete(`/medical-reports/${report.id}`);
      setReports((previous) =>
        previous.filter((item) => item.id !== report.id)
      );
      setMessage("Medical report deleted successfully.");
    } catch (err) {
      setError(err.message || "Unable to delete medical report.");
    }
  };

  const selectedPatientName = patients.find(
    (patient) => String(patient.id) === selectedPatient
  )?.name;

  return (
    <section className="section-page">
      <div style={styles.header}>
        <div>
          <h1>Patient Care & Medical Records</h1>
          <p>
            Manage patient medical reports and keep important health
            documents organized.
          </p>
        </div>
        <span style={styles.headerIcon}>🩺</span>
      </div>

      <div className="section-card" style={styles.patientCard}>
        <h2>👤 Select Patient</h2>

        {loadingPatients ? (
          <p>Loading patients...</p>
        ) : patients.length === 0 ? (
          <p>No patients found. Please add a patient first.</p>
        ) : (
          <>
            <select
              value={selectedPatient}
              onChange={(e) => setSelectedPatient(e.target.value)}
              style={styles.select}
            >
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name}
                </option>
              ))}
            </select>

            <p style={styles.helper}>
              Managing records for: <strong>{selectedPatientName}</strong>
            </p>
          </>
        )}
      </div>

      {error && <p style={styles.error}>{error}</p>}
      {message && <p style={styles.success}>{message}</p>}

      {selectedPatient && (
        <>
          <div className="section-card" style={styles.formCard}>
            <h2>📄 Upload Medical Report</h2>
            <p style={styles.helper}>
              Upload prescriptions, test reports or other medical documents.
            </p>

            <form onSubmit={handleUpload}>
              <div style={styles.field}>
                <label style={styles.label}>Report Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Blood Test Report"
                  maxLength={200}
                  required
                  style={styles.input}
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Report Date *</label>
                <input
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  required
                  style={styles.input}
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Doctor's Notes</label>
                <textarea
                  value={doctorNotes}
                  onChange={(e) => setDoctorNotes(e.target.value)}
                  placeholder="Add important observations or instructions..."
                  rows={4}
                  style={styles.textarea}
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Select Report File *</label>
                <input
                  id="medical-report-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  required
                  style={styles.input}
                />
                <small style={styles.helper}>
                  Supported: PDF, JPG, JPEG, PNG · Maximum size: 10 MB
                </small>
              </div>

              <button
                type="submit"
                disabled={uploading}
                style={{
                  ...styles.primaryButton,
                  opacity: uploading ? 0.7 : 1,
                }}
              >
                {uploading ? "Uploading..." : "⬆ Upload Medical Report"}
              </button>
            </form>
          </div>

          <div className="section-card" style={styles.reportsCard}>
            <div style={styles.reportsHeader}>
              <div>
                <h2>📚 Medical Reports</h2>
                <p style={styles.helper}>
                  All uploaded reports for this patient.
                </p>
              </div>
              <span style={styles.count}>{reports.length} Reports</span>
            </div>

            {loadingReports ? (
              <p>Loading medical reports...</p>
            ) : reports.length === 0 ? (
              <div style={styles.empty}>
                <span style={{ fontSize: 36 }}>📂</span>
                <h3>No medical reports yet</h3>
                <p>Uploaded reports will appear here.</p>
              </div>
            ) : (
              <div style={styles.reportList}>
                {reports.map((report) => (
                  <div key={report.id} style={styles.reportItem}>
                    <div style={styles.reportInfo}>
                      <span style={styles.fileIcon}>
                        {report.file_type?.includes("pdf") ? "📕" : "🖼️"}
                      </span>

                      <div style={{ minWidth: 0 }}>
                        <h3 style={styles.reportTitle}>{report.title}</h3>
                        <p style={styles.fileName}>{report.file_name}</p>
                        <p style={styles.helper}>
                          Report date: {report.report_date}
                        </p>
                        {report.doctor_notes && (
                          <p style={styles.notes}>
                            {report.doctor_notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div style={styles.actions}>
                      <button
                        type="button"
                        onClick={() => openReport(report)}
                        style={styles.viewButton}
                      >
                        View / Download
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteReport(report)}
                        style={styles.deleteButton}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

const styles = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    marginBottom: 24,
  },
  headerIcon: {
    fontSize: 42,
    background: "#f0eaff",
    padding: 16,
    borderRadius: 18,
  },
  patientCard: {
    marginBottom: 22,
  },
  formCard: {
    marginBottom: 22,
  },
  reportsCard: {
    marginBottom: 22,
  },
  select: {
    width: "100%",
    maxWidth: 420,
    padding: 12,
    borderRadius: 10,
    border: "1px solid #d8cdef",
    background: "#fff",
    fontSize: 15,
    marginTop: 8,
  },
  helper: {
    color: "#77718a",
    fontSize: 13,
    marginTop: 6,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    marginBottom: 16,
  },
  label: {
    fontWeight: 600,
    color: "#49415e",
    fontSize: 14,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 12,
    borderRadius: 10,
    border: "1px solid #d8cdef",
    fontSize: 14,
    background: "#fff",
  },
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    padding: 12,
    borderRadius: 10,
    border: "1px solid #d8cdef",
    fontSize: 14,
    resize: "vertical",
    fontFamily: "inherit",
  },
  primaryButton: {
    padding: "12px 20px",
    border: "none",
    borderRadius: 10,
    background: "#8c72c7",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  reportsHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  count: {
    background: "#f0eaff",
    color: "#7256ae",
    padding: "7px 12px",
    borderRadius: 20,
    fontSize: 13,
    fontWeight: 600,
  },
  empty: {
    textAlign: "center",
    padding: "35px 10px",
    color: "#77718a",
  },
  reportList: {
    display: "flex",
    flexDirection: "column",
    gap: 14,
    marginTop: 20,
  },
  reportItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 16,
    padding: 16,
    border: "1px solid #eee8f7",
    borderRadius: 12,
    background: "#fdfbff",
  },
  reportInfo: {
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
    flex: "1 1 250px",
  },
  fileIcon: {
    fontSize: 28,
  },
  reportTitle: {
    margin: "0 0 5px",
    color: "#403653",
  },
  fileName: {
    fontSize: 12,
    color: "#8b829c",
    overflowWrap: "anywhere",
    margin: "3px 0",
  },
  notes: {
    fontSize: 13,
    color: "#655d76",
    marginTop: 8,
    whiteSpace: "pre-wrap",
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
  },
  viewButton: {
    padding: "9px 12px",
    border: "none",
    borderRadius: 8,
    background: "#eee8fb",
    color: "#684e9f",
    cursor: "pointer",
    fontWeight: 600,
  },
  deleteButton: {
    padding: "9px 12px",
    border: "none",
    borderRadius: 8,
    background: "#fff0f0",
    color: "#c04c4c",
    cursor: "pointer",
    fontWeight: 600,
  },
  error: {
    color: "#b42318",
    background: "#fff0ee",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  success: {
    color: "#18794e",
    background: "#eaf8f0",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
};
