
import { useState } from "react";
import { testBackendConnection } from "../services/api";

export default function BackendConnectionTest() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function checkConnection() {
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const data = await testBackendConnection();
      setResult(data);
    } catch (err) {
      setError(err.message || "Backend connection failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        maxWidth: "650px",
        margin: "60px auto",
        padding: "24px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <h1>CLARA Backend Connection Test</h1>

      <p>
        Test whether the React frontend can communicate with
        the FastAPI backend.
      </p>

      <button
        type="button"
        onClick={checkConnection}
        disabled={loading}
        style={{
          padding: "12px 18px",
          borderRadius: "8px",
          border: "none",
          cursor: loading ? "wait" : "pointer",
        }}
      >
        {loading ? "Checking..." : "Test Backend Connection"}
      </button>

      {result && (
        <section style={{ marginTop: "24px" }}>
          <h2 style={{ color: "green" }}>
            Backend connection successful!
          </h2>

          <pre
            style={{
              padding: "16px",
              borderRadius: "8px",
              background: "#f2f2f2",
              color: "#222",
              whiteSpace: "pre-wrap",
            }}
          >
            {JSON.stringify(result, null, 2)}
          </pre>
        </section>
      )}

      {error && (
        <section style={{ marginTop: "24px", color: "red" }}>
          <h2>Connection failed</h2>
          <p>{error}</p>
          <p>
            Check that the backend is running and its URL
            is configured correctly.
          </p>
        </section>
      )}
    </main>
  );
}
