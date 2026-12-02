
import { useCallback, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import DashboardNavbar from "./DashboardNavbar";
import api from "../services/api";

export default function DashboardLayout() {
  const [unreadAlertCount, setUnreadAlertCount] = useState(0);

  const loadUnreadAlerts = useCallback(async () => {
    const token = localStorage.getItem("clara_access_token");
    const role = localStorage.getItem("clara_user_role");
    const loggedIn =
      localStorage.getItem("clara_logged_in") === "true";

    if (!loggedIn || role !== "caregiver" || !token) {
      setUnreadAlertCount(0);
      return;
    }

    try {
      const patients = await api.get("/patients/");

      if (!Array.isArray(patients)) {
        return;
      }

      const results = await Promise.all(
        patients.map(async (patient) => {
          const alerts = await api.get(
            `/alerts/patient/${encodeURIComponent(patient.id)}`
          );

          if (!Array.isArray(alerts)) {
            return [];
          }

          return alerts;
        })
      );

      const unreadCount = results
        .flat()
        .filter((alert) => !alert.is_read).length;

      setUnreadAlertCount(unreadCount);
    } catch (error) {
      console.error("Unable to refresh unread alerts:", error);
    }
  }, []);

  useEffect(() => {
    loadUnreadAlerts();

    const intervalId = setInterval(() => {
      loadUnreadAlerts();
    }, 10000);

    return () => clearInterval(intervalId);
  }, [loadUnreadAlerts]);

  return (
    <div className="clara-app">
      <Sidebar unreadAlertCount={unreadAlertCount} />

      <div className="clara-main">
        <DashboardNavbar
          unreadAlertCount={unreadAlertCount}
        />

        <main className="clara-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
