import { Navigate, useLocation } from "react-router-dom";

export default function ProtectedRoute({
  children,
  allowedRole,
}) {
  const location = useLocation();

  const isLoggedIn =
    localStorage.getItem("clara_logged_in") === "true";

  const userRole = localStorage.getItem("clara_user_role");

  // User is not logged in
  if (!isLoggedIn) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  // Login state exists, but role is missing or invalid
  if (userRole !== "caregiver" && userRole !== "patient") {
    localStorage.removeItem("clara_logged_in");
    localStorage.removeItem("clara_user_role");
    localStorage.removeItem("clara_access_token");

    return <Navigate to="/login" replace />;
  }

  // User is logged in, but doesn't have permission for this route
  if (allowedRole && userRole !== allowedRole) {
    if (userRole === "patient") {
      return <Navigate to="/patient-dashboard" replace />;
    }

    return <Navigate to="/dashboard" replace />;
  }

  return children;
}