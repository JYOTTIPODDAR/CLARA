
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

let isRedirectingToLogin = false;

// Clear local session and redirect to login.
function clearSessionAndRedirect() {
  if (isRedirectingToLogin) {
    return;
  }

  isRedirectingToLogin = true;

  localStorage.removeItem("clara_access_token");
  localStorage.removeItem("clara_logged_in");
  localStorage.removeItem("clara_user_role");
  localStorage.removeItem("clara_patient_id");
  localStorage.removeItem("clara_user_name");
  localStorage.removeItem("clara_user_email");

  window.location.replace("/login");
}

// Send logout request directly to avoid recursive apiRequest calls.
export async function handleLogout() {
  if (isRedirectingToLogin) {
    return;
  }

  const token = localStorage.getItem("clara_access_token");

  try {
    if (token) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
    }
  } catch (error) {
    console.error("Server logout request failed:", error);
  } finally {
    clearSessionAndRedirect();
  }
}

// Common API request handler.
async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem("clara_access_token");

  const isFormData = options.body instanceof FormData;

  const headers = {
    ...options.headers,
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
  };

  // Do not manually set Content-Type for FormData.
  if (!isFormData && options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  // Attach JWT token.
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  // Handle expired or invalid token.
  if (response.status === 401) {
    if (endpoint === "/auth/logout") {
      clearSessionAndRedirect();
    } else {
      await handleLogout();
    }

    throw new Error("Session expired or invalid. Please log in again.");
  }

  // Handle empty response.
  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail || `API request failed (${response.status})`
    );
  }

  return data;
}

// API methods.
export const api = {
  get(endpoint) {
    return apiRequest(endpoint, {
      method: "GET",
    });
  },

  post(endpoint, body) {
    return apiRequest(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  // Upload audio and other files using FormData.
  upload(endpoint, formData) {
    return apiRequest(endpoint, {
      method: "POST",
      body: formData,
    });
  },

  put(endpoint, body) {
    return apiRequest(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },

  // PATCH request.
  patch(endpoint, body) {
    return apiRequest(endpoint, {
      method: "PATCH",
      ...(body !== undefined
        ? { body: JSON.stringify(body) }
        : {}),
    });
  },

  delete(endpoint) {
    return apiRequest(endpoint, {
      method: "DELETE",
    });
  },
};

// Test backend connection.
export async function testBackendConnection() {
  return api.get("/health");
}

export default api;
