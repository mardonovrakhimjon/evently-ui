/**
 * Evently API Client
 * Postman Collection endpointlariga to'liq moslashtirilgan xizmat
 */

const API_BASE_URL_KEY = "evently_api_base_url";
const DEFAULT_BASE_URL = "http://127.0.0.1:8000/api/v1";

class ApiClient {
  constructor() {
    this.baseUrl = localStorage.getItem(API_BASE_URL_KEY) || DEFAULT_BASE_URL;
    this.accessToken = localStorage.getItem("evently_access_token") || null;
    this.refreshToken = localStorage.getItem("evently_refresh_token") || null;
    this.user = JSON.parse(localStorage.getItem("evently_user") || "null");
  }

  setBaseUrl(url) {
    this.baseUrl = url.replace(/\/+$/, "");
    localStorage.setItem(API_BASE_URL_KEY, this.baseUrl);
  }

  getBaseUrl() {
    return this.baseUrl;
  }

  setSession(access, refresh, user = null) {
    this.accessToken = access;
    localStorage.setItem("evently_access_token", access);

    if (refresh) {
      this.refreshToken = refresh;
      localStorage.setItem("evently_refresh_token", refresh);
    }

    if (user) {
      this.user = user;
      localStorage.setItem("evently_user", JSON.stringify(user));
    }
  }

  clearSession() {
    this.accessToken = null;
    this.refreshToken = null;
    this.user = null;
    localStorage.removeItem("evently_access_token");
    localStorage.removeItem("evently_refresh_token");
    localStorage.removeItem("evently_user");
  }

  isAuthenticated() {
    return Boolean(this.accessToken);
  }

  isAdmin() {
    return this.user && (this.user.role === "admin" || this.user.is_staff);
  }

  getUser() {
    return this.user;
  }

  /**
   * Asosiy HTTP so'rov metodi (avtomatik Token yangilash bilan)
   */
  async request(endpoint, options = {}, isRetry = false) {
    const url = endpoint.startsWith("http") ? endpoint : `${this.baseUrl}${endpoint}`;
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };

    const isPublicAuthEndpoint =
      endpoint.includes("/auth/login/") ||
      endpoint.includes("/auth/register/") ||
      endpoint.includes("/auth/token/refresh/");

    if (this.accessToken && !headers["Authorization"] && !isPublicAuthEndpoint) {
      headers["Authorization"] = `Bearer ${this.accessToken}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      // 204 No Content
      if (response.status === 204) {
        return { ok: true, status: 204 };
      }

      // Agar Token muddati tugagan bo'lsa (401), bitta marta refresh qilib qayta urinib ko'rish
      if (response.status === 401 && this.refreshToken && !isRetry && !endpoint.includes("/auth/")) {
        const refreshed = await this.refreshAccessToken();
        if (refreshed) {
          return this.request(endpoint, options, true);
        } else {
          this.clearSession();
          window.dispatchEvent(new CustomEvent("evently:session_expired"));
        }
      }

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message = this.extractErrorMessage(data);
        const error = new Error(message);
        error.status = response.status;
        error.code = data.code || null;
        error.data = data;
        throw error;
      }

      return data;
    } catch (err) {
      throw err;
    }
  }

  extractErrorMessage(data) {
    if (!data || typeof data !== "object") return "Xatolik yuz berdi";
    if (Array.isArray(data) && data.length > 0) return String(data[0]);
    if (typeof data.detail === "string") return data.detail;
    if (typeof data.message === "string") return data.message;

    const messages = [];
    for (const [key, val] of Object.entries(data)) {
      if (key === "code") continue;
      if (Array.isArray(val) && val.length > 0) {
        messages.push(String(val[0]));
      } else if (typeof val === "string") {
        messages.push(val);
      }
    }
    return messages.length > 0 ? messages.join(" ") : "Xatolik yuz berdi";
  }

  // ==========================================
  // 1. Authentication & Profil Endpointlari
  // ==========================================

  async register(payload) {
    // payload: { email, password, first_name, last_name, phone_number }
    return this.request("/auth/register/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async login(email, password) {
    const data = await this.request("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (data.access) {
      this.setSession(data.access, data.refresh, data.user || null);
      if (!data.user) {
        try {
          await this.getMe();
        } catch {
          // Ignore getMe error if profile fetch fails
        }
      }
    }
    return data;
  }

  async refreshAccessToken() {
    try {
      const response = await fetch(`${this.baseUrl}/auth/token/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: this.refreshToken }),
      });
      if (!response.ok) return false;
      const data = await response.json();
      if (data.access) {
        this.setSession(data.access, null, null);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async getMe() {
    const data = await this.request("/auth/me/");
    if (data) {
      this.user = data;
      localStorage.setItem("evently_user", JSON.stringify(data));
    }
    return data;
  }

  async updateMe(payload) {
    // payload: { first_name, last_name, phone_number }
    const data = await this.request("/auth/me/", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    if (data) {
      this.user = { ...this.user, ...data };
      localStorage.setItem("evently_user", JSON.stringify(this.user));
    }
    return data;
  }

  // ==========================================
  // 2. Events (Tadbirlar) Endpointlari
  // ==========================================

  async getEvents(params = {}) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", params.page);
    if (params.page_size) query.set("page_size", params.page_size);
    if (params.search) query.set("search", params.search);
    if (params.event_type) query.set("event_type", params.event_type);
    if (params.status) query.set("status", params.status);
    if (params.ordering) query.set("ordering", params.ordering);

    const qs = query.toString();
    return this.request(`/events/${qs ? "?" + qs : ""}`);
  }

  async getEvent(id) {
    return this.request(`/events/${id}/`);
  }

  async createEvent(payload) {
    // Faqat Admin: { title, description, event_type, location, start_at, end_at, capacity }
    return this.request("/events/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async updateEvent(id, payload) {
    // Faqat Admin
    return this.request(`/events/${id}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  }

  async deleteEvent(id) {
    // Faqat Admin
    return this.request(`/events/${id}/`, {
      method: "DELETE",
    });
  }

  async closeEvent(id) {
    // Faqat Admin
    return this.request(`/events/${id}/close/`, {
      method: "POST",
    });
  }

  async getEventParticipants(id) {
    // Faqat Admin
    return this.request(`/events/${id}/participants/`);
  }

  // ==========================================
  // 3. Registration (Ro'yxatdan o'tish)
  // ==========================================

  async registerForEvent(id) {
    return this.request(`/events/${id}/register/`, {
      method: "POST",
    });
  }

  async unregisterFromEvent(id) {
    return this.request(`/events/${id}/unregister/`, {
      method: "POST",
    });
  }

  async getMyRegistrations() {
    return this.request("/me/registrations/");
  }

  // ==========================================
  // 4. Telegram Integratsiyasi
  // ==========================================

  async getTelegramLink(telegramUsername = "") {
    const payload = telegramUsername ? { telegram_username: telegramUsername } : {};
    return this.request("/telegram/link/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async unlinkTelegram() {
    return this.request("/telegram/link/", {
      method: "DELETE",
    });
  }
}

// Global instance eksport qilinadi
export const api = new ApiClient();
