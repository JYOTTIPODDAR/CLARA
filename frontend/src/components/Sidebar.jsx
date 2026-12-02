
import { NavLink, useNavigate } from "react-router-dom";
import {
  HeartPulse,
  LayoutDashboard,
  Users,
  MessagesSquare,
  Mic,
  Brain,
  Bell,
  BookOpen,
  Settings,
  LogOut,
  Headset,
} from "lucide-react";

const links = [
  {
    to: "/dashboard",
    label: "Dashboard",
    Icon: LayoutDashboard,
    end: true,
  },
  {
    to: "/dashboard/patient",
    label: "Patient Profile",
    Icon: Users,
    end: true,
  },
  {
    to: "/dashboard/conversations",
    label: "Conversations",
    Icon: MessagesSquare,
    end: true,
  },
  {
    to: "/dashboard/voice",
    label: "Voice Assistant",
    Icon: Mic,
    end: true,
  },
  {
    to: "/dashboard/memory",
    label: "Memory & Preferences",
    Icon: Brain,
    end: true,
  },
  {
    to: "/dashboard/alerts",
    label: "Alerts",
    Icon: Bell,
    end: true,
  },
  {
    to: "/dashboard/resources",
    label: "Caregiver Resources",
    Icon: BookOpen,
    end: true,
  },
  {
    to: "/dashboard/settings",
    label: "Settings",
    Icon: Settings,
    end: true,
  },
];

export default function Sidebar({ unreadAlertCount = 0 }) {
  const navigate = useNavigate();

  function logout() {
    localStorage.removeItem("clara_logged_in");
    navigate("/login", { replace: true });
  }

  return (
    <aside className="clara-sidebar">
      <NavLink
        to="/dashboard"
        end
        className="clara-brand"
      >
        <span className="brand-symbol">
          <HeartPulse size={27} />
        </span>

        <span>
          <strong>CLARA</strong>
          <small>AI Companion for Dementia Care</small>
        </span>
      </NavLink>

      <nav className="sidebar-links">
        {links.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <Icon size={20} />

            <span>{label}</span>

            {label === "Alerts" && unreadAlertCount > 0 && (
              <span className="alert-count">
                {unreadAlertCount > 99
                  ? "99+"
                  : unreadAlertCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-help">
        <Headset size={22} />

        <div>
          <strong>Need Help?</strong>
          <small>Get support anytime.</small>
        </div>
      </div>

      <button
        type="button"
        className="sidebar-logout"
        onClick={logout}
      >
        <LogOut size={20} />
        Logout
      </button>
    </aside>
  );
}
