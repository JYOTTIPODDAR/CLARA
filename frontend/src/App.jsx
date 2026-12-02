
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import LandingRouting from "./router/LandingRouting";
import AuthenticationRouting from "./router/AuthenticationRouting";
import DashboardRouting from "./router/DashboardRouting";

import ProtectedRoute from "./components/ProtectedRoute";
import BackendConnectionTest from "./components/BackendConnectionTest";

import PatientDashboard from "./Pages/PatientDashboard/PatientDashboard";
import Home from "./Pages/PatientDashboard/Home";
import Memories from "./Pages/PatientDashboard/Memories";
import MyDay from "./Pages/PatientDashboard/MyDay";
import CallCaregiver from "./Pages/PatientDashboard/CallCaregiver";
import CalmCorner from "./Pages/PatientDashboard/CalmCorner";
import Settings from "./Pages/PatientDashboard/Settings";

import "./App.css";

const router = createBrowserRouter([
  ...LandingRouting,
  ...AuthenticationRouting,
  ...DashboardRouting,

  // Temporary route for testing the backend connection.
  {
    path: "/backend-test",
    element: <BackendConnectionTest />,
  },

  {
    path: "/patient-dashboard",
    element: (
      <ProtectedRoute allowedRole="patient">
        <PatientDashboard />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: "memories",
        element: <Memories />,
      },
      {
        path: "day",
        element: <MyDay />,
      },
      {
        path: "caregiver",
        element: <CallCaregiver />,
      },
      {
        path: "calm",
        element: <CalmCorner />,
      },
      {
        path: "settings",
        element: <Settings />,
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
