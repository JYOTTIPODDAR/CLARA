
import { Bell, ChevronDown, Menu } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function DashboardNavbar({
  onMenuClick,
  unreadAlertCount = 0,
}) {
  const navigate = useNavigate();

  return (
    <header className="dashboard-topbar">
      <button
        type="button"
        className="dashboard-mobile-menu"
        onClick={onMenuClick}
        aria-label="Toggle dashboard menu"
      >
        <Menu size={22} />
      </button>

      <div className="dashboard-topbar-spacer" />

      <div className="dashboard-topbar-actions">
        <button
          className="dashboard-notification"
          type="button"
          aria-label={`${unreadAlertCount} unread notifications`}
          title="View alerts"
          onClick={() => navigate("/dashboard/alerts")}
        >
          <Bell size={21} />

          {unreadAlertCount > 0 && (
            <span>
              {unreadAlertCount > 99
                ? "99+"
                : unreadAlertCount}
            </span>
          )}
        </button>

        <div className="dashboard-user">
          <div className="dashboard-avatar">JA</div>

          <div className="dashboard-user-info">
            <strong>Caregiver</strong>
            <small>Caregiver Account</small>
          </div>

          <ChevronDown size={17} />
        </div>
      </div>
    </header>
  );
}
