import { api } from "./api.js";

// Global App State
const state = {
  activeTab: "events", // 'events' | 'my_registrations' | 'admin_panel' | 'telegram'
  events: [],
  totalEvents: 0,
  currentPage: 1,
  pageSize: 9,
  filters: {
    search: "",
    event_type: "",
    status: "",
    ordering: "start_at",
  },
  myRegistrations: [],
  selectedEvent: null,
  activeParticipants: [],
  loading: false,
};

// ==========================================
// Toast Bildirishnomalar Tizimi
// ==========================================
export function showToast(message, type = "info", duration = 4000) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast border ${
    type === "success"
      ? "bg-emerald-950/90 border-emerald-500/50 text-emerald-200"
      : type === "error"
      ? "bg-rose-950/90 border-rose-500/50 text-rose-200"
      : type === "warning"
      ? "bg-amber-950/90 border-amber-500/50 text-amber-200"
      : "bg-indigo-950/90 border-indigo-500/50 text-indigo-200"
  }`;

  const iconSvg =
    type === "success"
      ? `<svg class="w-5 h-5 text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>`
      : type === "error"
      ? `<svg class="w-5 h-5 text-rose-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>`
      : type === "warning"
      ? `<svg class="w-5 h-5 text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`
      : `<svg class="w-5 h-5 text-indigo-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;

  toast.innerHTML = `
    ${iconSvg}
    <div class="flex-1 text-sm font-medium leading-snug">${message}</div>
    <button class="opacity-60 hover:opacity-100 text-lg leading-none cursor-pointer">&times;</button>
  `;

  toast.querySelector("button").onclick = () => toast.remove();
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(50px)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ==========================================
// Sana va Vaqtni Chiroyli Formatlash
// ==========================================
function formatDateTime(isoString) {
  if (!isoString) return "Belgilanmagan";
  const date = new Date(isoString);
  return date.toLocaleString("uz-UZ", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateRange(startIso, endIso) {
  if (!startIso) return "";
  const s = new Date(startIso);
  const e = endIso ? new Date(endIso) : null;
  const sStr = s.toLocaleDateString("uz-UZ", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  if (!e) return sStr;
  const eStr = e.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
  return `${sStr} — ${eStr}`;
}

// ==========================================
// Event Typelar va Statuslarning Ranglari
// ==========================================
function getEventTypeBadge(type) {
  const map = {
    seminar: { label: "Seminar", cls: "badge-seminar" },
    masterclass: { label: "Master-klass", cls: "badge-masterclass" },
    training: { label: "Trening", cls: "badge-training" },
    workshop: { label: "Vorkshop", cls: "badge-workshop" },
    conference: { label: "Konferensiya", cls: "badge-conference" },
  };
  const item = map[type] || { label: type, cls: "badge-seminar" };
  return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${item.cls}">${item.label}</span>`;
}

function getEventStatusBadge(status, isFinished = false) {
  if (status === "closed") {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold badge-closed">Yopilgan</span>`;
  }
  if (isFinished || status === "finished") {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold badge-finished">Tugagan</span>`;
  }
  const map = {
    open: { label: "Ochiq", cls: "badge-upcoming" },
    upcoming: { label: "Kutilmoqda", cls: "badge-upcoming" },
    ongoing: { label: "Davom etmoqda", cls: "badge-ongoing" },
  };
  const item = map[status] || { label: status, cls: "badge-upcoming" };
  return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold ${item.cls}">${item.label}</span>`;
}

// ==========================================
// Asosiy Ma'lumotlarni Yuklash
// ==========================================
export async function loadEvents() {
  const grid = document.getElementById("events-grid");
  const countEl = document.getElementById("events-count-badge");
  if (!grid) return;

  grid.innerHTML = `
    <div class="col-span-full py-16 text-center text-slate-400">
      <div class="inline-block w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-3"></div>
      <p class="text-sm font-medium">Tadbirlar yuklanmoqda...</p>
    </div>
  `;

  try {
    const data = await api.getEvents({
      page: state.currentPage,
      page_size: state.pageSize,
      search: state.filters.search,
      event_type: state.filters.event_type,
      status: state.filters.status,
      ordering: state.filters.ordering,
    });

    state.events = data.results || (Array.isArray(data) ? data : []);
    state.totalEvents = data.count || state.events.length;

    if (countEl) countEl.innerText = `${state.totalEvents} ta tadbir`;

    renderEventsGrid();
    renderPagination(data.previous, data.next);
  } catch (err) {
    grid.innerHTML = `
      <div class="col-span-full py-12 text-center text-rose-400 glass-card rounded-2xl p-6">
        <svg class="w-12 h-12 mx-auto text-rose-500/80 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        <p class="font-semibold text-base mb-1">Serverga ulanishda xatolik yuz berdi!</p>
        <p class="text-xs text-slate-400 mb-4">${err.message || "Backend ishlamayotgan bo'lishi mumkin"}</p>
        <button id="retry-events-btn" class="px-4 py-2 bg-rose-600/30 hover:bg-rose-600/50 border border-rose-500/50 rounded-xl text-xs font-semibold cursor-pointer">Qayta urinish</button>
      </div>
    `;
    const btn = document.getElementById("retry-events-btn");
    if (btn) btn.onclick = () => loadEvents();
  }
}

// ==========================================
// Tadbirlar Gridini Chizish
// ==========================================
function renderEventsGrid() {
  const grid = document.getElementById("events-grid");
  if (!grid) return;

  if (state.events.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full py-16 text-center text-slate-400 glass-card rounded-3xl p-8">
        <div class="w-16 h-16 mx-auto rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 mb-4 border border-indigo-500/20">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
        </div>
        <h3 class="text-lg font-bold text-slate-200 mb-1">Hech qanday tadbir topilmadi</h3>
        <p class="text-xs text-slate-400 max-w-sm mx-auto">Qidiruv parametrlarini o'zgartirib ko'ring yoki keyinroq qayta tekshiring.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = state.events
    .map((event) => {
      const isUnlimited = event.capacity === null || event.capacity === undefined;
      const isFull = !isUnlimited && event.available_seats !== null && event.available_seats <= 0;
      const isClosed = event.status === "closed";
      const isFinished = event.is_finished || event.status === "finished";
      const isRegistered = event.is_registered;

      const regCount = event.registered_count ?? 0;
      // Joylar foizi (Capacity progress)
      const percent = isUnlimited
        ? 0
        : Math.min(100, Math.round((regCount / (event.capacity || 1)) * 100));

      return `
        <div class="glass-card rounded-3xl p-6 flex flex-col justify-between group relative overflow-hidden" data-id="${event.id}">
          <!-- Gradient Top Accent Glow -->
          <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-60 group-hover:opacity-100 transition-opacity"></div>
          
          <div>
            <!-- Header Badges -->
            <div class="flex items-center justify-between gap-2 mb-4">
              ${getEventTypeBadge(event.event_type)}
              ${getEventStatusBadge(event.status, isFinished)}
            </div>

            <!-- Title -->
            <h3 class="text-xl font-bold text-white group-hover:text-indigo-300 transition-colors line-clamp-1 mb-2 font-display">
              ${escapeHtml(event.title)}
            </h3>

            <!-- Description -->
            <p class="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-4">
              ${escapeHtml(event.description || "Tadbir haqida batafsil ma'lumot berilmagan.")}
            </p>

            <!-- Metadata List -->
            <div class="space-y-2 mb-5 text-xs text-slate-300">
              <div class="flex items-center gap-2">
                <svg class="w-4 h-4 text-indigo-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                <span class="truncate">${formatDateRange(event.start_at, event.end_at)}</span>
              </div>
              <div class="flex items-center gap-2">
                <svg class="w-4 h-4 text-pink-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                <span class="truncate">${escapeHtml(event.location || "Online")}</span>
              </div>
            </div>

            <!-- Capacity Progress Bar -->
            <div class="mb-5 bg-slate-900/60 p-3 rounded-2xl border border-white/5">
              <div class="flex items-center justify-between text-xs mb-1.5 font-medium">
                <span class="text-slate-400">Band qilingan joylar:</span>
                <span class="${isFull ? 'text-rose-400' : 'text-emerald-400'} font-semibold">
                  ${
                    isUnlimited
                      ? `${regCount} / ∞ (Cheklanmagan)`
                      : `${regCount} / ${event.capacity} (${event.available_seats} ta bo'sh)`
                  }
                </span>
              </div>
              <div class="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                <div class="h-full rounded-full transition-all duration-500 ${
                  isUnlimited
                    ? 'bg-gradient-to-r from-indigo-500 to-cyan-400'
                    : isFull
                    ? 'bg-rose-500'
                    : percent > 80
                    ? 'bg-amber-500'
                    : 'bg-gradient-to-r from-indigo-500 to-emerald-400'
                }" style="width: ${isUnlimited ? 100 : percent}%"></div>
              </div>
            </div>
          </div>

          <!-- Bottom Actions -->
          <div class="flex items-center gap-2 pt-2 border-t border-white/5">
            <button class="view-detail-btn flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700/80 text-xs font-semibold text-slate-200 transition-colors cursor-pointer text-center" data-id="${event.id}">
              Tafsilotlar
            </button>

            ${
              isRegistered
                ? `
                <button class="unregister-btn flex-1 py-2.5 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-300 transition-all cursor-pointer text-center" data-id="${event.id}">
                  Chiqish ✕
                </button>
              `
                : isClosed || isFinished
                ? `
                <button disabled class="flex-1 py-2.5 px-3 rounded-xl bg-slate-800/40 text-xs font-medium text-slate-500 cursor-not-allowed text-center">
                  ${isClosed ? "Yopilgan" : "Tugagan"}
                </button>
              `
                : isFull
                ? `
                <button disabled class="flex-1 py-2.5 px-3 rounded-xl bg-slate-800/40 text-xs font-medium text-amber-500/60 cursor-not-allowed text-center">
                  Joy qolmagan
                </button>
              `
                : `
                <button class="register-btn flex-1 py-2.5 px-3 rounded-xl btn-emerald text-xs font-bold text-white transition-all cursor-pointer text-center shadow-lg shadow-emerald-500/20" data-id="${event.id}">
                  Yozilish 🎟
                </button>
              `
            }
          </div>
        </div>
      `;
    })
    .join("");

  attachGridListeners();
}

// Grid elementlariga click hodisalarini ulash
function attachGridListeners() {
  document.querySelectorAll(".view-detail-btn").forEach((btn) => {
    btn.onclick = () => openEventDetailModal(btn.dataset.id);
  });

  document.querySelectorAll(".register-btn").forEach((btn) => {
    btn.onclick = () => handleRegister(btn.dataset.id);
  });

  document.querySelectorAll(".unregister-btn").forEach((btn) => {
    btn.onclick = () => handleUnregister(btn.dataset.id);
  });
}

// ==========================================
// Sahifalash (Pagination)
// ==========================================
function renderPagination(hasPrev, hasNext) {
  const container = document.getElementById("pagination-container");
  if (!container) return;

  const totalPages = Math.ceil(state.totalEvents / state.pageSize) || 1;

  container.innerHTML = `
    <div class="flex items-center justify-between text-xs text-slate-400">
      <div>Jami ${state.totalEvents} tadan ${(state.currentPage - 1) * state.pageSize + 1} - ${Math.min(
    state.currentPage * state.pageSize,
    state.totalEvents
  )} ko'rsatilmoqda</div>
      <div class="flex items-center gap-2">
        <button id="prev-page-btn" ${!hasPrev ? "disabled" : ""} class="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/60 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-700 font-semibold cursor-pointer">
          Oldingi
        </button>
        <span class="px-3 py-1.5 rounded-lg bg-indigo-600/30 border border-indigo-500/40 font-bold text-indigo-300">
          ${state.currentPage} / ${totalPages}
        </span>
        <button id="next-page-btn" ${!hasNext ? "disabled" : ""} class="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/60 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-700 font-semibold cursor-pointer">
          Keyingi
        </button>
      </div>
    </div>
  `;

  const prevBtn = document.getElementById("prev-page-btn");
  const nextBtn = document.getElementById("next-page-btn");
  if (prevBtn) {
    prevBtn.onclick = () => {
      if (state.currentPage > 1) {
        state.currentPage--;
        loadEvents();
      }
    };
  }
  if (nextBtn) {
    nextBtn.onclick = () => {
      if (state.currentPage < totalPages) {
        state.currentPage++;
        loadEvents();
      }
    };
  }
}

// ==========================================
// Ro'yxatdan o'tish (Register) va Chiqish (Unregister)
// ==========================================
async function handleRegister(eventId) {
  if (!api.isAuthenticated()) {
    showToast("Tadbirga yozilish uchun avval tizimga kiring!", "warning");
    openAuthModal("login");
    return;
  }

  try {
    const res = await api.registerForEvent(eventId);
    showToast(res.message || "Tadbirga muvaffaqiyatli ro'yxatdan o'tdingiz! 🎟", "success");
    await loadEvents();
    if (state.activeTab === "my_registrations") {
      loadMyRegistrations();
    }
  } catch (err) {
    // Biznes qoidalari xatolarini foydalanuvchiga tushunarli qilib ko'rsatish
    let msg = err.message;
    if (err.code === "already_registered") {
      msg = "Siz ushbu tadbirga allaqachon yozilgansiz! (BR-1)";
    } else if (err.code === "event_full") {
      msg = "Kechirasiz, tadbirda bo'sh joy qolmagan! (BR-2)";
    } else if (err.code === "event_started") {
      msg = "Tadbir boshlangan yoki tugagan, yozilish mumkin emas! (BR-3)";
    } else if (err.code === "event_closed") {
      msg = "Ushbu tadbir qabuli yopilgan! (BR-5)";
    }
    showToast(msg, "error");
  }
}

async function handleUnregister(eventId) {
  if (!confirm("Haqiqatan ham ro'yxatdan chiqmoqchimisiz? Joyingiz boshqa ishtirokchilar uchun ochiladi.")) {
    return;
  }

  try {
    const res = await api.unregisterFromEvent(eventId);
    showToast(res.message || "Ro'yxatdan muvaffaqiyatli chiqdingiz.", "info");
    await loadEvents();
    if (state.activeTab === "my_registrations") {
      loadMyRegistrations();
    }
  } catch (err) {
    let msg = err.message;
    if (err.code === "event_started") {
      msg = "Boshlangan tadbirdan chiqib bo'lmaydi! (BR-6)";
    }
    showToast(msg, "error");
  }
}

// ==========================================
// Mening Ro'yxatlarim (My Registrations)
// ==========================================
export async function loadMyRegistrations() {
  const container = document.getElementById("my-registrations-container");
  if (!container) return;

  if (!api.isAuthenticated()) {
    container.innerHTML = `
      <div class="py-16 text-center glass-card rounded-3xl p-8">
        <p class="text-sm text-slate-300 mb-4">Ro'yxatlaringizni ko'rish uchun avval tizimga kiring.</p>
        <button id="login-my-reg-btn" class="px-5 py-2.5 btn-gradient rounded-xl text-xs font-bold cursor-pointer">Tizimga kirish</button>
      </div>
    `;
    document.getElementById("login-my-reg-btn").onclick = () => openAuthModal("login");
    return;
  }

  container.innerHTML = `
    <div class="py-16 text-center text-slate-400">
      <div class="inline-block w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-3"></div>
      <p class="text-sm font-medium">Ro'yxatlaringiz yuklanmoqda...</p>
    </div>
  `;

  try {
    const data = await api.getMyRegistrations();
    state.myRegistrations = Array.isArray(data) ? data : data.results || [];

    if (state.myRegistrations.length === 0) {
      container.innerHTML = `
        <div class="py-16 text-center text-slate-400 glass-card rounded-3xl p-8">
          <div class="w-16 h-16 mx-auto rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 mb-4 border border-indigo-500/20">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z"/></svg>
          </div>
          <h3 class="text-lg font-bold text-slate-200 mb-1">Siz hali birorta tadbirga yozilmagansiz</h3>
          <p class="text-xs text-slate-400 max-w-sm mx-auto mb-5">Tadbirlar ro'yxatidan o'zingizga qiziq mavzuni tanlang va ro'yxatdan o'ting.</p>
          <button id="goto-events-btn" class="px-5 py-2.5 btn-gradient rounded-xl text-xs font-bold cursor-pointer">Tadbirlarni ko'rish</button>
        </div>
      `;
      document.getElementById("goto-events-btn").onclick = () => switchTab("events");
      return;
    }

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${state.myRegistrations
          .map((reg) => {
            const ev = reg.event;
            const isActive = reg.status === "active";
            return `
              <div class="glass-card rounded-3xl p-6 flex flex-col justify-between border ${
                isActive ? "border-emerald-500/30" : "border-slate-700/50 opacity-75"
              }">
                <div>
                  <div class="flex items-center justify-between mb-3">
                    <span class="px-2.5 py-1 rounded-full text-xs font-bold ${
                      isActive ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-slate-700 text-slate-400"
                    }">
                      ${isActive ? "Faol ishtirokchi ✓" : "Bekor qilingan ✕"}
                    </span>
                    <span class="text-xs text-slate-400">Yozilgan: ${formatDateTime(reg.created_at || reg.registered_at)}</span>
                  </div>

                  <h4 class="text-lg font-bold text-white mb-2 font-display line-clamp-1">${escapeHtml(ev.title)}</h4>
                  
                  <div class="space-y-1.5 text-xs text-slate-300 mb-4">
                    <div class="flex items-center gap-2">
                      <svg class="w-4 h-4 text-indigo-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                      <span>${formatDateTime(ev.start_at)}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <svg class="w-4 h-4 text-pink-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                      <span class="truncate">${escapeHtml(ev.location)}</span>
                    </div>
                  </div>
                </div>

                <div class="pt-4 border-t border-white/5 flex items-center justify-between">
                  <button class="view-detail-btn text-xs text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer" data-id="${ev.id}">
                    Tadbir tafsiloti →
                  </button>

                  ${
                    isActive
                      ? `
                    <button class="unregister-my-btn px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-300 cursor-pointer" data-id="${ev.id}">
                      Chiqish
                    </button>
                  `
                      : ""
                  }
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;

    container.querySelectorAll(".view-detail-btn").forEach((btn) => {
      btn.onclick = () => openEventDetailModal(btn.dataset.id);
    });

    container.querySelectorAll(".unregister-my-btn").forEach((btn) => {
      btn.onclick = () => handleUnregister(btn.dataset.id);
    });
  } catch (err) {
    container.innerHTML = `<div class="p-6 text-center text-rose-400">${err.message}</div>`;
  }
}

// ==========================================
// Admin Boshqaruv Paneli (Admin Panel)
// ==========================================
export async function loadAdminPanel() {
  const container = document.getElementById("admin-events-table-body");
  if (!container) return;

  if (!api.isAdmin()) {
    document.getElementById("admin-panel-container").innerHTML = `
      <div class="p-12 text-center text-rose-400 glass-card rounded-3xl">
        <svg class="w-12 h-12 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m0 0v2m0-2h2m-2 0H10m4-8a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
        <p class="text-base font-bold">Ushbu bo'lim faqat tizim Adminlari uchun ruxsat etilgan!</p>
        <p class="text-xs text-slate-400 mt-1">Admin hisobingiz bilan tizimga kiring.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400">Yuklanmoqda...</td></tr>`;

  try {
    const data = await api.getEvents({ page_size: 50, ordering: "-start_at" });
    const events = data.results || (Array.isArray(data) ? data : []);

    if (events.length === 0) {
      container.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400">Tadbirlar mavjud emas</td></tr>`;
      return;
    }

    container.innerHTML = events
      .map((ev) => `
        <tr class="border-b border-slate-800/80 hover:bg-slate-800/30 transition-colors text-xs text-slate-300">
          <td class="py-3 px-4 font-bold text-white">${ev.id}</td>
          <td class="py-3 px-4 font-semibold text-white max-w-xs truncate font-display">${escapeHtml(ev.title)}</td>
          <td class="py-3 px-4">${getEventTypeBadge(ev.event_type)}</td>
          <td class="py-3 px-4">${formatDateTime(ev.start_at)}</td>
          <td class="py-3 px-4 font-medium">
            <span class="text-emerald-400 font-bold">${ev.registered_count || 0}</span> / ${ev.capacity ?? "∞"}
          </td>
          <td class="py-3 px-4">${getEventStatusBadge(ev.status, ev.is_finished)}</td>
          <td class="py-3 px-4 text-right">
            <div class="flex items-center justify-end gap-1.5">
              <button class="admin-part-btn p-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 cursor-pointer" title="Qatnashuvchilar" data-id="${ev.id}">
                👥
              </button>
              <button class="admin-edit-btn px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 font-semibold cursor-pointer inline-flex items-center gap-1" title="Tahrirlash" data-id="${ev.id}">
                ✏️ <span class="hidden sm:inline">Tahrirlash</span>
              </button>
              ${
                ev.status !== "closed"
                  ? `
                <button class="admin-close-btn p-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 cursor-pointer" title="Yopish" data-id="${ev.id}">
                  🔒
                </button>
              `
                  : ""
              }
              <button class="admin-del-btn p-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 cursor-pointer" title="O'chirish" data-id="${ev.id}">
                🗑
              </button>
            </div>
          </td>
        </tr>
      `)
      .join("");

    attachAdminActions();
  } catch (err) {
    container.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-rose-400">${err.message}</td></tr>`;
  }
}

function attachAdminActions() {
  document.querySelectorAll(".admin-part-btn").forEach((btn) => {
    btn.onclick = () => openParticipantsModal(btn.dataset.id);
  });

  document.querySelectorAll(".admin-edit-btn").forEach((btn) => {
    btn.onclick = () => openEditEventModal(btn.dataset.id);
  });

  document.querySelectorAll(".admin-close-btn").forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm("Tadbirni muddatidan oldin yopmoqchimisiz? Yangi qabul to'xtatiladi.")) return;
      try {
        await api.closeEvent(btn.dataset.id);
        showToast("Tadbir yopildi (Status: Closed)", "success");
        loadAdminPanel();
        loadEvents();
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  });

  document.querySelectorAll(".admin-del-btn").forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm("Haqiqatan ham ushbu tadbirni o'chirmoqchimisiz?")) return;
      try {
        await api.deleteEvent(btn.dataset.id);
        showToast("Tadbir muvaffaqiyatli o'chirildi", "info");
        loadAdminPanel();
        loadEvents();
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  });
}

// ==========================================
// Qatnashuvchilar Modal Oynasi (Participants)
// ==========================================
async function openParticipantsModal(eventId) {
  const modal = document.getElementById("participants-modal");
  const content = document.getElementById("participants-list-content");
  if (!modal || !content) return;

  modal.classList.remove("hidden");
  content.innerHTML = `
    <div class="py-12 text-center text-slate-400">
      <div class="inline-block w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-2"></div>
      <p class="text-xs">Qatnashuvchilar ro'yxati olinmoqda...</p>
    </div>
  `;

  try {
    const data = await api.getEventParticipants(eventId);
    const list = Array.isArray(data) ? data : data.results || [];
    if (!list || list.length === 0) {
      content.innerHTML = `
        <div class="py-12 text-center text-slate-400">
          <p class="text-sm">Ushbu tadbirga hali hech kim ro'yxatdan o'tmagan.</p>
        </div>
      `;
      return;
    }

    content.innerHTML = `
      <div class="mb-3 text-xs text-slate-400 flex items-center justify-between">
        <span>Faol qatnashuvchilar soni: <strong class="text-white">${data.count ?? list.length}</strong></span>
      </div>
      <div class="max-h-80 overflow-y-auto space-y-2 pr-1">
        ${list
          .map((item, idx) => {
            const displayName = item.full_name || `${item.first_name || ""} ${item.last_name || ""}`.trim() || item.email;
            return `
            <div class="p-3 bg-slate-900/60 rounded-xl border border-white/5 flex items-center justify-between text-xs">
              <div class="flex items-center gap-3">
                <span class="w-6 h-6 rounded-full bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 flex items-center justify-center font-bold text-xs">
                  ${idx + 1}
                </span>
                <div>
                  <h5 class="font-bold text-white">${escapeHtml(displayName)}</h5>
                  <p class="text-slate-400 text-xs">${escapeHtml(item.email)} ${item.phone_number ? `· ${escapeHtml(item.phone_number)}` : ""}</p>
                </div>
              </div>
              <div class="text-right text-slate-400 text-xs">
                ${formatDateTime(item.registered_at)}
              </div>
            </div>
          `;
          })
          .join("")}
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<div class="p-4 text-center text-rose-400">${err.message}</div>`;
  }
}

// ==========================================
// Tadbir Tafsilotlari Modali (Event Details)
// ==========================================
async function openEventDetailModal(eventId) {
  const modal = document.getElementById("event-detail-modal");
  const content = document.getElementById("event-detail-content");
  if (!modal || !content) return;

  modal.classList.remove("hidden");
  content.innerHTML = `
    <div class="py-16 text-center text-slate-400">
      <div class="inline-block w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-3"></div>
      <p class="text-xs">Tadbir tafsilotlari yuklanmoqda...</p>
    </div>
  `;

  try {
    const ev = await api.getEvent(eventId);
    const isRegistered = ev.is_registered;
    const isUnlimited = ev.capacity === null || ev.capacity === undefined;
    const isFull = !isUnlimited && ev.available_seats !== null && ev.available_seats <= 0;
    const isClosed = ev.status === "closed";
    const isFinished = ev.is_finished || ev.status === "finished";

    content.innerHTML = `
      <div class="space-y-6">
        <div class="flex items-center justify-between gap-2">
          ${getEventTypeBadge(ev.event_type)}
          ${getEventStatusBadge(ev.status, isFinished)}
        </div>

        <div>
          <h2 class="text-2xl font-bold text-white font-display mb-3">${escapeHtml(ev.title)}</h2>
          <p class="text-sm text-slate-300 leading-relaxed whitespace-pre-line">${escapeHtml(ev.description || "Tavsif yo'q")}</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-900/60 p-4 rounded-2xl border border-white/5 text-xs">
          <div>
            <span class="text-slate-400 block mb-1">Boshlanish vaqti:</span>
            <span class="font-bold text-white">${formatDateTime(ev.start_at)}</span>
          </div>
          <div>
            <span class="text-slate-400 block mb-1">Tugash vaqti:</span>
            <span class="font-bold text-white">${formatDateTime(ev.end_at)}</span>
          </div>
          <div>
            <span class="text-slate-400 block mb-1">Manzil:</span>
            <span class="font-bold text-white">${escapeHtml(ev.location)}</span>
          </div>
          <div>
            <span class="text-slate-400 block mb-1">Bo'sh joylar:</span>
            <span class="font-bold text-emerald-400">${isUnlimited ? "Cheklanmagan (∞)" : `${ev.available_seats} / ${ev.capacity}`}</span>
          </div>
        </div>

        <div class="pt-4 border-t border-white/10 flex flex-wrap items-center justify-end gap-3">
          ${
            api.isAdmin()
              ? `
              <button id="modal-edit-event-btn" class="px-4 py-2.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/40 text-xs font-bold text-indigo-300 cursor-pointer mr-auto">
                ✏️ Tahrirlash
              </button>
            `
              : ""
          }
          <button id="close-detail-btn" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer">
            Yopish
          </button>
          ${
            isRegistered
              ? `
              <button id="modal-unregister-btn" class="px-5 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-bold text-rose-300 cursor-pointer">
                Ro'yxatdan chiqish
              </button>
            `
              : isClosed || isFinished || isFull
              ? `
              <button disabled class="px-5 py-2.5 rounded-xl bg-slate-800 text-xs font-bold text-slate-500 cursor-not-allowed">
                ${isClosed ? "Yopilgan" : isFinished ? "Tugagan" : "Joylar to'lgan"}
              </button>
            `
              : `
              <button id="modal-register-btn" class="px-6 py-2.5 rounded-xl btn-emerald text-xs font-bold text-white cursor-pointer shadow-lg shadow-emerald-500/20">
                Tadbirga yozilish 🎟
              </button>
            `
          }
        </div>
      </div>
    `;

    document.getElementById("close-detail-btn").onclick = () => modal.classList.add("hidden");

    const editEventBtn = document.getElementById("modal-edit-event-btn");
    if (editEventBtn) {
      editEventBtn.onclick = () => {
        modal.classList.add("hidden");
        openEditEventModal(ev.id);
      };
    }

    const regBtn = document.getElementById("modal-register-btn");
    if (regBtn) {
      regBtn.onclick = async () => {
        modal.classList.add("hidden");
        await handleRegister(ev.id);
      };
    }

    const unregBtn = document.getElementById("modal-unregister-btn");
    if (unregBtn) {
      unregBtn.onclick = async () => {
        modal.classList.add("hidden");
        await handleUnregister(ev.id);
      };
    }
  } catch (err) {
    content.innerHTML = `<div class="p-6 text-center text-rose-400">${err.message}</div>`;
  }
}

// ==========================================
// Tadbir Yaratish va Tahrirlash (Admin Modal)
// ==========================================
let editingEventId = null;

export function openCreateEventModal() {
  editingEventId = null;
  const modal = document.getElementById("event-form-modal");
  const title = document.getElementById("event-form-title");
  const form = document.getElementById("event-form");
  const statusWrapper = document.getElementById("event-status-wrapper");
  if (!modal || !form) return;

  title.innerText = "Yangi Tadbir Yaratish (Admin)";
  form.reset();
  if (statusWrapper) statusWrapper.classList.add("hidden");

  // Ertangi kun sanasini standart sifatida o'rnatish
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(14, 0, 0, 0);

  const tomorrowEnd = new Date(tomorrow);
  tomorrowEnd.setHours(17, 0, 0, 0);

  const toLocalIso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  document.getElementById("event-input-start").value = toLocalIso(tomorrow);
  document.getElementById("event-input-end").value = toLocalIso(tomorrowEnd);
  document.getElementById("event-input-capacity").value = 50;

  modal.classList.remove("hidden");
}

async function openEditEventModal(eventId) {
  editingEventId = eventId;
  const modal = document.getElementById("event-form-modal");
  const title = document.getElementById("event-form-title");
  const statusWrapper = document.getElementById("event-status-wrapper");
  if (!modal) return;

  title.innerText = "Tadbirni Tahrirlash (Admin)";
  if (statusWrapper) statusWrapper.classList.remove("hidden");

  try {
    const ev = await api.getEvent(eventId);
    document.getElementById("event-input-title").value = ev.title || "";
    document.getElementById("event-input-type").value = ev.event_type || "seminar";
    document.getElementById("event-input-location").value = ev.location || "";
    document.getElementById("event-input-capacity").value = ev.capacity ?? "";
    document.getElementById("event-input-desc").value = ev.description || "";
    const statusInput = document.getElementById("event-input-status");
    if (statusInput) statusInput.value = ev.status || "open";

    const toLocalIso = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
    document.getElementById("event-input-start").value = toLocalIso(ev.start_at);
    document.getElementById("event-input-end").value = toLocalIso(ev.end_at);

    modal.classList.remove("hidden");
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ==========================================
// Telegram Integratsiyasi Bo'limi
// ==========================================
export async function loadTelegramTab() {
  const container = document.getElementById("telegram-tab-content");
  if (!container) return;

  if (!api.isAuthenticated()) {
    container.innerHTML = `
      <div class="py-16 text-center glass-card rounded-3xl p-8 max-w-lg mx-auto">
        <div class="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/10 flex items-center justify-center text-cyan-400 mb-4 border border-cyan-500/20">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
        </div>
        <h3 class="text-xl font-bold text-white mb-2 font-display">Telegram Bot bilan Bog'lanish</h3>
        <p class="text-xs text-slate-400 mb-6">Telegram orqali tadbirlar eslatmasi va bildirishnomalarni olish uchun avval tizimga kiring.</p>
        <button id="tg-login-btn" class="px-6 py-2.5 btn-gradient rounded-xl text-xs font-bold cursor-pointer">Tizimga kirish</button>
      </div>
    `;
    document.getElementById("tg-login-btn").onclick = () => openAuthModal("login");
    return;
  }

  try {
    await api.getMe();
  } catch {
    if (!api.isAuthenticated()) {
      loadTelegramTab();
      return;
    }
  }

  const user = api.getUser();
  const isLinked = Boolean(user?.is_telegram_linked || user?.telegram_chat_id);
  const tgUsername = user?.telegram_username ? `@${user.telegram_username.replace(/^@/, "")}` : "";

  container.innerHTML = `
    <div class="max-w-2xl mx-auto glass-card rounded-3xl p-8 border border-white/10 relative overflow-hidden">
      <div class="flex items-center gap-4 mb-6">
        <div class="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/30">
          <svg class="w-8 h-8" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/></svg>
        </div>
        <div>
          <h3 class="text-xl font-bold text-white font-display">Telegram Bildirishnomalari</h3>
          <p class="text-xs text-slate-400">Tadbirlarga yozilganda va tadbirdan 24 soat oldin avtomatik eslatmalar oling.</p>
        </div>
      </div>

      <div class="p-4 rounded-2xl mb-6 border ${
        isLinked ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-300" : "bg-slate-900/60 border-white/5 text-slate-300"
      }">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2.5">
            <span class="w-3 h-3 rounded-full ${isLinked ? "bg-emerald-400 animate-pulse" : "bg-slate-500"}"></span>
            <span class="text-xs font-bold uppercase tracking-wider">${isLinked ? "Telegram Ulangan" : "Telegram Ulanmagan"}</span>
          </div>
          ${
            isLinked
              ? `<span class="text-xs text-emerald-400/90 font-semibold">${tgUsername ? `${escapeHtml(tgUsername)} · ` : ""}ID: ${user?.telegram_chat_id || "Bog'langan"}</span>`
              : tgUsername
              ? `<span class="text-xs text-slate-400">Kiritilgan user: <strong class="text-indigo-300">${escapeHtml(tgUsername)}</strong></span>`
              : ""
          }
        </div>
      </div>

      <div id="tg-action-box" class="space-y-4">
        ${
          isLinked
            ? `
          <div class="text-xs text-slate-300 space-y-2">
            <p>✅ Sizning profilingiz Telegram botimizga muvaffaqiyatli bog'langan.</p>
            <p>Barcha muhim xabarnomalar va eslatmalar Telegram orqali avtomatik yuboriladi.</p>
          </div>
          <button id="unlink-tg-btn" class="px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-300 cursor-pointer">
            Telegram bog'lanishini uzish
          </button>
        `
            : `
          <p class="text-xs text-slate-300 leading-relaxed">
            Botimiz orqali bildirishnomalarni faollashtirish uchun avval <strong>Telegram foydalanuvchi nomingizni (username)</strong> kiriting, so'ng berilgan havola orqali botda <strong>/start</strong> tugmasini bosing:
          </p>
          <form id="tg-link-form" class="space-y-3">
            <div>
              <label for="tg-username-input" class="block text-xs font-semibold text-slate-300 mb-1.5">Telegram foydalanuvchi nomi (username)</label>
              <input
                type="text"
                id="tg-username-input"
                required
                value="${escapeHtml(tgUsername)}"
                placeholder="@username (masalan: @ali_dev)"
                class="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <p class="text-[11px] text-slate-400 mt-1">Kamida 5 ta belgi (harf, raqam yoki _). Telegram profilingizdagi @username bilan bir xil bo'lishi kerak.</p>
            </div>
            <button type="submit" id="get-tg-link-btn" class="w-full py-3 btn-gradient rounded-xl text-xs font-bold text-white cursor-pointer shadow-lg shadow-indigo-500/25">
              Telegram Botga Bog'lanish Havolasini Olish 🔗
            </button>
          </form>
        `
        }
      </div>

      <div id="tg-link-result" class="hidden mt-6 p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/40"></div>
    </div>
  `;

  const unlinkBtn = document.getElementById("unlink-tg-btn");
  if (unlinkBtn) {
    unlinkBtn.onclick = async () => {
      if (!confirm("Telegram bog'lanishini uzmoqchimisiz?")) return;
      try {
        await api.unlinkTelegram();
        await api.getMe();
        showToast("Telegram hisobi uzildi.", "info");
        loadTelegramTab();
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  }

  const tgForm = document.getElementById("tg-link-form");
  const btn = document.getElementById("get-tg-link-btn");
  if (tgForm && btn) {
    tgForm.onsubmit = async (e) => {
      e.preventDefault();
      const input = document.getElementById("tg-username-input");
      const rawUsername = input ? input.value.trim() : "";
      const cleaned = rawUsername.replace(/^@/, "");

      if (!/^[a-zA-Z0-9_]{5,32}$/.test(cleaned)) {
        showToast("Telegram username 5-32 ta belgi (harf, raqam yoki _) dan iborat bo'lishi kerak.", "warning");
        if (input) input.focus();
        return;
      }

      btn.innerText = "Havola generatsiya qilinmoqda...";
      btn.disabled = true;
      try {
        const data = await api.getTelegramLink(cleaned);
        const botUrl = data.link || data.bot_url;
        const linkToken = data.link_token || (botUrl && botUrl.includes("start=") ? botUrl.split("start=")[1] : "");

        if (api.user) {
          api.user.telegram_username = data.telegram_username || cleaned;
          localStorage.setItem("evently_user", JSON.stringify(api.user));
        }

        const resBox = document.getElementById("tg-link-result");
        resBox.classList.remove("hidden");
        resBox.innerHTML = `
          <p class="text-xs font-bold text-white mb-2">
            @${escapeHtml(cleaned)} uchun havola tayyor! Quyidagi tugma orqali botni oching:
          </p>
          <a href="${escapeHtml(botUrl)}" target="_blank" rel="noopener noreferrer" class="block w-full py-2.5 px-4 bg-sky-500 hover:bg-sky-400 text-white font-bold text-xs rounded-xl text-center mb-3 transition-colors">
            Telegram Botni Ochish →
          </a>
          <p class="text-xs text-slate-400 mb-1">Yoki botga quyidagi buyruqni yuboring:</p>
          <code class="block p-2 bg-slate-900 rounded-lg text-xs font-mono text-indigo-300 select-all mb-3">/start ${escapeHtml(linkToken)}</code>
          <button type="button" id="refresh-tg-status-btn" class="w-full py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-semibold text-emerald-300 cursor-pointer">
            Botda /start bosdim — Holatni yangilash 🔄
          </button>
        `;
        const refreshBtn = document.getElementById("refresh-tg-status-btn");
        if (refreshBtn) {
          refreshBtn.onclick = () => loadTelegramTab();
        }
        showToast("Telegram havolasi yaratildi!", "success");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        btn.innerText = "Telegram Botga Bog'lanish Havolasini Olish 🔗";
        btn.disabled = false;
      }
    };
  }
}

// ==========================================
// Foydalanuvchi Sessiyasi va Header UI
// ==========================================
export function updateAuthUI() {
  const user = api.getUser();
  const isAuth = api.isAuthenticated();

  const authGuest = document.getElementById("header-auth-guest");
  const authUser = document.getElementById("header-auth-user");
  const userDisplayName = document.getElementById("user-display-name");
  const userRoleBadge = document.getElementById("user-role-badge");
  const adminTabBtn = document.getElementById("tab-btn-admin");
  const myRegTabBtn = document.getElementById("tab-btn-my-reg");
  const mobileAdminBtn = document.getElementById("mobile-tab-btn-admin");
  const mobileMyRegBtn = document.getElementById("mobile-tab-btn-my-reg");

  if (isAuth && user) {
    if (authGuest) authGuest.classList.add("hidden");
    if (authUser) authUser.classList.remove("hidden");
    if (userDisplayName) userDisplayName.innerText = `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.email;
    const isAdmin = user.role === "admin" || user.is_staff;
    if (userRoleBadge) {
      userRoleBadge.innerText = isAdmin ? "ADMIN" : "USER";
      userRoleBadge.className = `px-2 py-0.5 rounded-full text-[10px] font-bold ${
        isAdmin ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" : "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40"
      }`;
    }
    [adminTabBtn, mobileAdminBtn].forEach((btn) => {
      if (!btn) return;
      if (isAdmin) btn.classList.remove("hidden");
      else btn.classList.add("hidden");
    });
    [myRegTabBtn, mobileMyRegBtn].forEach((btn) => {
      if (btn) btn.classList.remove("hidden");
    });
  } else {
    if (authGuest) authGuest.classList.remove("hidden");
    if (authUser) authUser.classList.add("hidden");
    [adminTabBtn, mobileAdminBtn, myRegTabBtn, mobileMyRegBtn].forEach((btn) => {
      if (btn) btn.classList.add("hidden");
    });
  }
}

// ==========================================
// Tablar Almashinuvi
// ==========================================
export function switchTab(tabName) {
  state.activeTab = tabName;

  document.querySelectorAll(".tab-pane").forEach((pane) => pane.classList.add("hidden"));
  document.querySelectorAll(".tab-nav-btn").forEach((btn) => {
    btn.classList.remove("border-indigo-500", "text-indigo-400", "bg-indigo-600/10");
    btn.classList.add("border-transparent", "text-slate-400");
  });

  const activePane = document.getElementById(`tab-pane-${tabName}`);
  const activeBtn = document.getElementById(`tab-btn-${tabName}`);

  if (activePane) activePane.classList.remove("hidden");
  if (activeBtn) {
    activeBtn.classList.add("border-indigo-500", "text-indigo-400", "bg-indigo-600/10");
    activeBtn.classList.remove("border-transparent", "text-slate-400");
  }

  if (tabName === "events") loadEvents();
  if (tabName === "my_registrations") loadMyRegistrations();
  if (tabName === "admin_panel") loadAdminPanel();
  if (tabName === "telegram") loadTelegramTab();
}

// ==========================================
// Auth Modali (Login & Register)
// ==========================================
export function openAuthModal(mode = "login") {
  const modal = document.getElementById("auth-modal");
  if (!modal) return;

  modal.classList.remove("hidden");
  switchAuthMode(mode);
}

function switchAuthMode(mode) {
  const loginForm = document.getElementById("auth-login-form");
  const registerForm = document.getElementById("auth-register-form");
  const loginTab = document.getElementById("auth-tab-login");
  const regTab = document.getElementById("auth-tab-register");

  if (mode === "login") {
    loginForm.classList.remove("hidden");
    registerForm.classList.add("hidden");
    loginTab.className = "flex-1 py-2 font-bold text-xs border-b-2 border-indigo-500 text-indigo-400 cursor-pointer";
    regTab.className = "flex-1 py-2 font-bold text-xs border-b-2 border-transparent text-slate-400 cursor-pointer";
  } else {
    loginForm.classList.add("hidden");
    registerForm.classList.remove("hidden");
    regTab.className = "flex-1 py-2 font-bold text-xs border-b-2 border-indigo-500 text-indigo-400 cursor-pointer";
    loginTab.className = "flex-1 py-2 font-bold text-xs border-b-2 border-transparent text-slate-400 cursor-pointer";
  }
}

// ==========================================
// Xavfsizlik Uchun HTML Escape
// ==========================================
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ==========================================
// DOM Yuklanganda Boshlang'ich Sozlamalar
// ==========================================
document.addEventListener("DOMContentLoaded", async () => {
  updateAuthUI();
  if (api.isAuthenticated()) {
    try {
      await api.getMe();
      updateAuthUI();
    } catch {
      updateAuthUI();
    }
  }
  loadEvents();

  window.addEventListener("evently:session_expired", () => {
    updateAuthUI();
    showToast("Sessiya muddati tugadi, iltimos tizimga qayta kiring.", "warning");
    if (state.activeTab === "telegram") loadTelegramTab();
    if (state.activeTab === "my_registrations") loadMyRegistrations();
    if (state.activeTab === "admin_panel") loadAdminPanel();
  });

  // Tab tugmalari
  document.querySelectorAll(".tab-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      if (tab) switchTab(tab);
    });
  });

  // Login / Register Triggerlar
  const openLoginBtn = document.getElementById("open-login-btn");
  const openRegisterBtn = document.getElementById("open-register-btn");
  if (openLoginBtn) openLoginBtn.onclick = () => openAuthModal("login");
  if (openRegisterBtn) openRegisterBtn.onclick = () => openAuthModal("register");

  // Auth Modal Tablari
  const tabLogin = document.getElementById("auth-tab-login");
  const tabReg = document.getElementById("auth-tab-register");
  if (tabLogin) tabLogin.onclick = () => switchAuthMode("login");
  if (tabReg) tabReg.onclick = () => switchAuthMode("register");

  // Auth Modal Yopish
  const closeAuthBtn = document.getElementById("close-auth-modal-btn");
  if (closeAuthBtn) closeAuthBtn.onclick = () => document.getElementById("auth-modal").classList.add("hidden");

  // Login Submit
  const loginForm = document.getElementById("auth-login-form");
  if (loginForm) {
    loginForm.onsubmit = async (e) => {
      e.preventDefault();
      const email = document.getElementById("login-email").value.trim();
      const password = document.getElementById("login-password").value;
      const submitBtn = loginForm.querySelector("button[type=submit]");

      submitBtn.innerText = "Kirilmoqda...";
      submitBtn.disabled = true;

      try {
        await api.login(email, password);
        showToast("Xush kelibsiz! Tizimga muvaffaqiyatli kirdingiz.", "success");
        document.getElementById("auth-modal").classList.add("hidden");
        updateAuthUI();
        loadEvents();
      } catch (err) {
        showToast(err.message || "Email yoki parol noto'g'ri!", "error");
      } finally {
        submitBtn.innerText = "Kirish";
        submitBtn.disabled = false;
      }
    };
  }

  // Register Submit
  const regForm = document.getElementById("auth-register-form");
  if (regForm) {
    regForm.onsubmit = async (e) => {
      e.preventDefault();
      const payload = {
        first_name: document.getElementById("reg-first-name").value.trim(),
        last_name: document.getElementById("reg-last-name").value.trim(),
        email: document.getElementById("reg-email").value.trim(),
        phone_number: document.getElementById("reg-phone").value.trim(),
        password: document.getElementById("reg-password").value,
      };

      const submitBtn = regForm.querySelector("button[type=submit]");
      submitBtn.innerText = "Ro'yxatdan o'tilmoqda...";
      submitBtn.disabled = true;

      try {
        await api.register(payload);
        showToast("Ro'yxatdan muvaffaqiyatli o'tdingiz! Endi login qilishingiz mumkin.", "success");
        switchAuthMode("login");
        document.getElementById("login-email").value = payload.email;
      } catch (err) {
        showToast(err.message || "Ro'yxatdan o'tishda xatolik yuz berdi!", "error");
      } finally {
        submitBtn.innerText = "Ro'yxatdan o'tish";
        submitBtn.disabled = false;
      }
    };
  }

  // Tezkor Test Hisoblarini To'ldirish Tugmalari
  const fillAdminBtn = document.getElementById("fill-test-admin-btn");
  const fillUserBtn = document.getElementById("fill-test-user-btn");
  if (fillAdminBtn) {
    fillAdminBtn.onclick = () => {
      document.getElementById("login-email").value = "admin@example.com";
      document.getElementById("login-password").value = "Admin12345!";
    };
  }
  if (fillUserBtn) {
    fillUserBtn.onclick = () => {
      document.getElementById("login-email").value = "testuser@example.com";
      document.getElementById("login-password").value = "User12345!";
    };
  }

  // Logout
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.onclick = () => {
      api.clearSession();
      showToast("Tizimdan chiqdingiz", "info");
      updateAuthUI();
      switchTab("events");
    };
  }

  // Qidiruv va Filtrlash
  let searchTimeout = null;
  const searchInput = document.getElementById("filter-search");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        state.filters.search = e.target.value.trim();
        state.currentPage = 1;
        loadEvents();
      }, 400);
    });
  }

  const typeFilter = document.getElementById("filter-event-type");
  if (typeFilter) {
    typeFilter.addEventListener("change", (e) => {
      state.filters.event_type = e.target.value;
      state.currentPage = 1;
      loadEvents();
    });
  }

  const statusFilter = document.getElementById("filter-status");
  if (statusFilter) {
    statusFilter.addEventListener("change", (e) => {
      state.filters.status = e.target.value;
      state.currentPage = 1;
      loadEvents();
    });
  }

  const orderFilter = document.getElementById("filter-ordering");
  if (orderFilter) {
    orderFilter.addEventListener("change", (e) => {
      state.filters.ordering = e.target.value;
      state.currentPage = 1;
      loadEvents();
    });
  }

  // Yangi Tadbir Yaratish Tugmasi (Admin)
  const openCreateBtn = document.getElementById("open-create-event-btn");
  if (openCreateBtn) openCreateBtn.onclick = () => openCreateEventModal();

  // Tadbir Formasi Submit (Yaratish yoki Tahrirlash)
  const eventForm = document.getElementById("event-form");
  if (eventForm) {
    eventForm.onsubmit = async (e) => {
      e.preventDefault();
      const rawCapacity = document.getElementById("event-input-capacity").value.trim();
      const payload = {
        title: document.getElementById("event-input-title").value.trim(),
        event_type: document.getElementById("event-input-type").value,
        location: document.getElementById("event-input-location").value.trim(),
        capacity: rawCapacity === "" ? null : parseInt(rawCapacity, 10),
        description: document.getElementById("event-input-desc").value.trim(),
        start_at: new Date(document.getElementById("event-input-start").value).toISOString(),
        end_at: new Date(document.getElementById("event-input-end").value).toISOString(),
      };
      if (editingEventId) {
        const statusInput = document.getElementById("event-input-status");
        if (statusInput && statusInput.value) {
          payload.status = statusInput.value;
        }
      }

      const submitBtn = eventForm.querySelector("button[type=submit]");
      submitBtn.innerText = "Saqlanmoqda...";
      submitBtn.disabled = true;

      try {
        if (editingEventId) {
          await api.updateEvent(editingEventId, payload);
          showToast("Tadbir muvaffaqiyatli tahrirlandi!", "success");
        } else {
          await api.createEvent(payload);
          showToast("Yangi tadbir muvaffaqiyatli yaratildi!", "success");
        }
        document.getElementById("event-form-modal").classList.add("hidden");
        loadEvents();
        if (state.activeTab === "admin_panel") loadAdminPanel();
      } catch (err) {
        showToast(err.message || "Tadbirni saqlashda xatolik!", "error");
      } finally {
        submitBtn.innerText = "Saqlash";
        submitBtn.disabled = false;
      }
    };
  }

  // Modal Yopish Tugmalari
  document.querySelectorAll(".close-modal-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.closest(".fixed").classList.add("hidden");
    });
  });

  // API Base URL Sozlash Tugmasi
  const openApiConfigBtn = document.getElementById("open-api-config-btn");
  if (openApiConfigBtn) {
    openApiConfigBtn.onclick = () => {
      const current = api.getBaseUrl();
      const next = prompt("Evently Backend API URL manzilini kiriting:", current);
      if (next && next.trim()) {
        api.setBaseUrl(next.trim());
        showToast(`API URL o'zgartirildi: ${next.trim()}`, "info");
        loadEvents();
      }
    };
  }
});
