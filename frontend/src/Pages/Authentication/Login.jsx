
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Mail,
  Lock,
  Heart,
  Eye,
  EyeOff,
  UserRound,
  Stethoscope,
  ArrowLeft,
} from "lucide-react";
import api from "../../services/api";
import "./Auth.css";

export default function Login() {
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function clearSession() {
    localStorage.removeItem("clara_access_token");
    localStorage.removeItem("clara_logged_in");
    localStorage.removeItem("clara_user_role");
    localStorage.removeItem("clara_patient_id");
    localStorage.removeItem("clara_user_name");
    localStorage.removeItem("clara_user_email");
  }

  function handleRoleSelect(role) {
    setSelectedRole(role);
    setEmail("");
    setPassword("");
    setError("");
    setShowPassword(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }

    if (!selectedRole) {
      setError("Please select your role first.");
      return;
    }

    setLoading(true);

    try {
      if (selectedRole === "patient") {
        // Authenticate the patient against the backend database.
        const tokenData = await api.post("/auth/patient-login", {
          email: normalizedEmail,
          password,
        });

        if (!tokenData?.access_token) {
          throw new Error(
            "Patient login did not return an access token."
          );
        }

        const token = tokenData.access_token;
        const tokenParts = token.split(".");

        if (tokenParts.length !== 3) {
          throw new Error("Invalid authentication token received.");
        }

        // Decode JWT claims only to obtain the patient ID for routing.
        // The backend verifies the signature and authorizes API requests.
        const base64Payload = tokenParts[1]
          .replace(/-/g, "+")
          .replace(/_/g, "/");

        const paddedPayload = base64Payload.padEnd(
          Math.ceil(base64Payload.length / 4) * 4,
          "="
        );

        let payload;

        try {
          payload = JSON.parse(atob(paddedPayload));
        } catch {
          throw new Error("Unable to read the patient identity.");
        }

        const subject = payload?.sub;

        if (
          typeof subject !== "string" ||
          !subject.startsWith("patient:")
        ) {
          throw new Error("Invalid patient identity received.");
        }

        const patientId = Number(subject.slice("patient:".length));

        if (!Number.isInteger(patientId) || patientId <= 0) {
          throw new Error("Invalid patient ID received.");
        }

        // Start a clean patient session.
        clearSession();

        localStorage.setItem("clara_access_token", token);
        localStorage.setItem("clara_logged_in", "true");
        localStorage.setItem("clara_user_role", "patient");
        localStorage.setItem("clara_patient_id", String(patientId));
        localStorage.setItem("clara_user_name", "Patient");
        localStorage.setItem("clara_user_email", normalizedEmail);

        navigate("/patient-dashboard", { replace: true });
        return;
      }

      // Existing caregiver login flow.
      const tokenData = await api.post("/auth/login", {
        email: normalizedEmail,
        password,
      });

      if (!tokenData?.access_token) {
        throw new Error("The server did not return an access token.");
      }

      const token = tokenData.access_token;

      // Store token temporarily so api.js can fetch caregiver profile.
      clearSession();
      localStorage.setItem("clara_access_token", token);

      const caregiver = await api.get("/caregiver/me");

      localStorage.setItem("clara_logged_in", "true");
      localStorage.setItem("clara_user_role", "caregiver");
      localStorage.setItem(
        "clara_user_name",
        caregiver.name || "Caregiver"
      );
      localStorage.setItem(
        "clara_user_email",
        caregiver.email || normalizedEmail
      );

      navigate("/dashboard", { replace: true });
    } catch (err) {
      clearSession();

      setError(
        err.message ||
          "Unable to log in. Please check your credentials and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <section className="auth-side">
          <Link to="/" className="auth-brand">
            <span className="auth-brand-icon">
              <Heart />
            </span>
            <span>
              <strong>CLARA</strong>
              <small>AI Companion for Dementia Care</small>
            </span>
          </Link>

          <div className="auth-side-copy">
            <span className="auth-eyebrow">CLARA PORTAL</span>
            <h1>
              Care That <span>Understands.</span>
            </h1>
            <p>
              A caring companion designed to support patients and caregivers
              with personalized assistance.
            </p>

            <ul className="auth-benefits">
              <li>
                <span className="auth-check">✓</span>
                Personalized patient support
              </li>
              <li>
                <span className="auth-check">✓</span>
                Caregiver dashboard and patient profiles
              </li>
              <li>
                <span className="auth-check">✓</span>
                Memory preferences and conversations
              </li>
              <li>
                <span className="auth-check">✓</span>
                A more supportive care experience
              </li>
            </ul>
          </div>

          <div className="auth-illustration">
            <div className="auth-emoji">💜 🤖</div>
            <p>Your care makes a difference.</p>
          </div>

          <div className="auth-side-footer">
            Made with care for patients and caregivers.
          </div>
        </section>

        <section className="auth-form-panel">
          <div className="auth-form">
            {!selectedRole ? (
              <>
                <h2>Welcome to CLARA</h2>
                <p>Please select your role to continue.</p>

                <div className="role-options">
                  <button
                    type="button"
                    className="role-card"
                    onClick={() => handleRoleSelect("caregiver")}
                  >
                    <Stethoscope size={30} />
                    <strong>Caregiver</strong>
                    <span>Manage patient care and preferences</span>
                  </button>

                  <button
                    type="button"
                    className="role-card"
                    onClick={() => handleRoleSelect("patient")}
                  >
                    <UserRound size={30} />
                    <strong>Patient</strong>
                    <span>Access your personal companion</span>
                  </button>
                </div>

                <div className="auth-divider">OR</div>

                <p className="auth-switch">
                  New caregiver? <Link to="/signup">Create an account</Link>
                </p>

                <p className="auth-switch">
                  <Link to="/">← Back to home</Link>
                </p>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="role-back-button"
                  onClick={() => handleRoleSelect("")}
                  disabled={loading}
                >
                  <ArrowLeft size={16} />
                  Change role
                </button>

                <h2>
                  {selectedRole === "caregiver"
                    ? "Caregiver Login"
                    : "Patient Login"}
                </h2>

                <p>
                  {selectedRole === "caregiver"
                    ? "Enter your registered email and password to access the caregiver dashboard."
                    : "Enter the email and password provided by your caregiver."}
                </p>

                {error && (
                  <div className="auth-error" role="alert">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit}>
                  <div className="auth-field">
                    <label htmlFor="login-email">Email Address</label>

                    <div className="auth-input-wrap">
                      <Mail />
                      <input
                        id="login-email"
                        type="email"
                        placeholder="Enter your email address"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        required
                        disabled={loading}
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="login-password">Password</label>

                    <div className="auth-input-wrap">
                      <Lock />
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="current-password"
                        required
                        disabled={loading}
                      />

                      <button
                        type="button"
                        className="auth-eye"
                        onClick={() =>
                          setShowPassword((previous) => !previous)
                        }
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        disabled={loading}
                      >
                        {showPassword ? <EyeOff /> : <Eye />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="auth-submit"
                    disabled={loading}
                  >
                    {loading
                      ? "Please wait..."
                      : `Login as ${
                          selectedRole === "caregiver"
                            ? "Caregiver"
                            : "Patient"
                        }`}
                  </button>
                </form>

                {selectedRole === "caregiver" ? (
                  <p className="auth-switch">
                    Don't have a caregiver account?{" "}
                    <Link to="/signup">Sign Up</Link>
                  </p>
                ) : (
                  <p className="auth-switch">
                    Need a patient account? Please contact your caregiver.
                  </p>
                )}

                <p className="auth-switch">
                  <Link to="/">← Back to home</Link>
                </p>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
