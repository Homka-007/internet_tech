const API_BASE = "";

const TOKEN_STORAGE_KEY = "n2_auth_token";
const USER_STORAGE_KEY = "n2_auth_user";

function getAuthToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

function getStoredUser() {
  const data = localStorage.getItem(USER_STORAGE_KEY);
  try {
    return data ? JSON.parse(data) : null;
  } catch (e) {
    return null;
  }
}

function setAuthSession(token, user) {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  updateNavigationAuth();
}

function clearAuthSession() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
  updateNavigationAuth();
}

document.addEventListener("DOMContentLoaded", () => {
  updateNavigationAuth();

  initCampusMap();
  initContactForm();
  initIndexTeachers();
  initTeachersCatalog();
  initTeacherDetail();
  initAuthPage();
  initApplicationsPage();
});

function updateNavigationAuth() {
  const authNavItems = document.querySelectorAll("#auth-nav-item");
  const user = getStoredUser();

  authNavItems.forEach(item => {
    if (user && user.full_name) {
      const shortName = user.full_name.split(" ")[0];
      item.innerHTML = `<a href="auth.html" class="nav-link" style="background: #eff6ff; color: #1d4ed8; border-color: #93c5fd;">${escapeHtml(shortName)}</a>`;
    } else {
      const isAuthPage = window.location.pathname.endsWith("auth.html");
      item.innerHTML = `<a href="auth.html" class="nav-link ${isAuthPage ? 'active' : ''}">Вход</a>`;
    }
  });
}

async function initIndexTeachers() {
  const container = document.getElementById("index-teachers-grid");
  if (!container) return;

  try {
    const res = await fetch(`${API_BASE}/api/teachers`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const teachers = await res.json();

    const featured = teachers.slice(0, 6);
    container.innerHTML = "";

    featured.forEach(t => {
      const card = document.createElement("article");
      card.className = "teacher-card";
      card.innerHTML = `
        <img src="${escapeHtml(t.photo_url)}" alt="${escapeHtml(t.short_name)}" class="teacher-photo" width="300" height="300">
        <div class="teacher-body">
          <h3 class="teacher-name">${escapeHtml(t.short_name)}</h3>
          <p class="teacher-title">${escapeHtml(t.title)}</p>
          <p class="teacher-desc">${escapeHtml(t.degree)}, ${escapeHtml(t.rank)}. Стаж: ${t.experience} лет.</p>
          <div class="teacher-footer">
            <span>Стаж: ${t.experience} лет</span>
            <a href="teacher-detail.html?id=${t.id}">Подробнее</a>
          </div>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (err) {
    console.error("Ошибка загрузки преподавателей для главной:", err);
    container.innerHTML = `<p style="grid-column: 1 / -1; color: #dc2626;">Не удалось загрузить данные преподавателей с сервера.</p>`;
  }
}

let loadedTeachersList = [];

async function initTeachersCatalog() {
  const container = document.getElementById("teachers-container");
  const filterForm = document.getElementById("teacher-filter-form");
  if (!container || !filterForm) return;

  const degreeSelect = document.getElementById("degree-select");
  const sortSelect = document.getElementById("sort-select");
  const resetBtn = document.getElementById("reset-filter-btn");

  try {
    const res = await fetch(`${API_BASE}/api/teachers`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    loadedTeachersList = await res.json();
    applyFilterAndSort();
  } catch (err) {
    console.error("Ошибка загрузки каталога преподавателей:", err);
    container.innerHTML = `<p style="grid-column: 1 / -1; color: #dc2626;">Ошибка подключения к серверу базы данных.</p>`;
    return;
  }

  function applyFilterAndSort() {
    const selectedDegree = degreeSelect.value;
    const selectedSort = sortSelect.value;

    let filtered = loadedTeachersList.filter(t => {
      if (selectedDegree === "all") return true;
      return t.role_category === selectedDegree;
    });

    filtered.sort((a, b) => {
      if (selectedSort === "name-asc") {
        return a.short_name.localeCompare(b.short_name, "ru");
      } else if (selectedSort === "name-desc") {
        return b.short_name.localeCompare(a.short_name, "ru");
      } else if (selectedSort === "exp") {
        return b.experience - a.experience;
      }
      return 0;
    });

    renderTeachers(filtered);
  }

  function renderTeachers(list) {
    container.innerHTML = "";
    if (list.length === 0) {
      container.innerHTML = `<div class="empty-filter-msg">По выбранному критерию преподавателей не найдено.</div>`;
      return;
    }

    list.forEach(t => {
      const card = document.createElement("article");
      card.className = "teacher-card";
      card.innerHTML = `
        <img src="${escapeHtml(t.photo_url)}" alt="${escapeHtml(t.full_name)}" class="teacher-photo" width="300" height="300">
        <div class="teacher-body">
          <h2 class="teacher-name">${escapeHtml(t.short_name)}</h2>
          <p class="teacher-title">${escapeHtml(t.title)}</p>
          <p class="teacher-desc">${escapeHtml(t.degree)}, ${escapeHtml(t.rank)}.<br>${escapeHtml(t.room)}</p>
          <div class="teacher-footer">
            <span>Стаж: ${t.experience} лет</span>
            <a href="teacher-detail.html?id=${t.id}">Профиль</a>
          </div>
        </div>
      `;
      container.appendChild(card);
    });
  }

  degreeSelect.addEventListener("change", applyFilterAndSort);
  sortSelect.addEventListener("change", applyFilterAndSort);

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      degreeSelect.value = "all";
      sortSelect.value = "name-asc";
      applyFilterAndSort();
    });
  }
}

async function initTeacherDetail() {
  const detailBox = document.getElementById("teacher-detail-box");
  if (!detailBox) return;

  const urlParams = new URLSearchParams(window.location.search);
  const teacherId = urlParams.get("id") || "1";

  try {
    const res = await fetch(`${API_BASE}/api/teachers/${teacherId}`);
    if (res.status === 404) {
      document.getElementById("teacher-full-name").textContent = "Преподаватель не найден";
      document.getElementById("teacher-bio").textContent = "Карточка преподавателя с указанным ID отсутствует в базе данных кафедры.";
      return;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const t = await res.json();

    document.title = `${t.full_name} — Кафедра Н2`;
    document.getElementById("teacher-full-name").textContent = t.full_name;
    document.getElementById("teacher-title-subtitle").textContent = `${t.title}`;

    const photoEl = document.getElementById("teacher-photo");
    photoEl.src = t.photo_url;
    photoEl.alt = t.full_name;

    document.getElementById("teacher-role-name").textContent = t.title.split(",")[0] || t.title;
    document.getElementById("teacher-degree").textContent = t.degree;
    document.getElementById("teacher-rank").textContent = t.rank;
    document.getElementById("teacher-exp").textContent = `${t.experience} лет`;
    document.getElementById("teacher-room").textContent = t.room;

    const emailEl = document.getElementById("teacher-email");
    emailEl.innerHTML = `<a href="mailto:${escapeHtml(t.email)}">${escapeHtml(t.email)}</a>`;

    document.getElementById("teacher-bio").textContent = t.bio;

    const discList = document.getElementById("teacher-disciplines-list");
    discList.innerHTML = "";
    const disciplines = t.disciplines.split(";").map(s => s.trim()).filter(Boolean);
    disciplines.forEach(d => {
      const li = document.createElement("li");
      li.textContent = d;
      discList.appendChild(li);
    });

    document.getElementById("teacher-consult-schedule").textContent = t.consult_schedule;
  } catch (err) {
    console.error("Ошибка загрузки преподавателя:", err);
    document.getElementById("teacher-full-name").textContent = "Ошибка загрузки";
    document.getElementById("teacher-bio").textContent = "Не удалось загрузить данные преподавателя с сервера.";
  }
}

function initAuthPage() {
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const profileBox = document.getElementById("auth-user-profile");
  const formsContainer = document.getElementById("auth-forms-container");

  if (!loginForm && !registerForm) return;

  const currentUser = getStoredUser();
  const token = getAuthToken();

  if (token && currentUser) {
    if (profileBox) {
      profileBox.style.display = "block";
      document.getElementById("profile-name").textContent = currentUser.full_name || "Пользователь";
      document.getElementById("profile-email").textContent = currentUser.email || "";
      document.getElementById("profile-created").textContent = currentUser.created_at || "Сегодня";
    }
    if (formsContainer) formsContainer.style.display = "none";

    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        clearAuthSession();
        window.location.reload();
      });
    }
    return;
  }

  if (loginForm) {
    const alertBox = document.getElementById("login-alert");
    const emailInput = document.getElementById("login-email");
    const pwdInput = document.getElementById("login-password");

    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFieldErrors(loginForm);
      if (alertBox) alertBox.style.display = "none";

      const email = emailInput.value.trim();
      const password = pwdInput.value;

      let valid = true;
      if (!email) {
        showFieldError(emailInput, document.getElementById("login-email-error"), "Введите email");
        valid = false;
      }
      if (!password) {
        showFieldError(pwdInput, document.getElementById("login-password-error"), "Введите пароль");
        valid = false;
      }
      if (!valid) return;

      try {
        const res = await fetch(`${API_BASE}/api/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password })       });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || "Ошибка авторизации");
        }

        setAuthSession(data.token, data.user);

        if (alertBox) {
          alertBox.className = "alert-box alert-success";
          alertBox.textContent = "Вход выполнен успешно! Перенаправление...";
          alertBox.style.display = "block";
        }
        setTimeout(() => {
          window.location.href = "applications.html";
        }, 800);
      } catch (err) {
        if (alertBox) {
          alertBox.className = "alert-box alert-warning";
          alertBox.textContent = err.message;
          alertBox.style.display = "block";
        }
      }
    });
  }

  if (registerForm) {
    const alertBox = document.getElementById("register-alert");
    const nameInput = document.getElementById("reg-name");
    const emailInput = document.getElementById("reg-email");
    const pwdInput = document.getElementById("reg-password");

    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFieldErrors(registerForm);
      if (alertBox) alertBox.style.display = "none";

      const fullName = nameInput.value.trim();
      const email = emailInput.value.trim();
      const password = pwdInput.value;

      let valid = true;
      if (fullName.length < 2) {
        showFieldError(nameInput, document.getElementById("reg-name-error"), "Укажите ФИО полностью");
        valid = false;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showFieldError(emailInput, document.getElementById("reg-email-error"), "Введите корректный email");
        valid = false;
      }
      if (password.length < 6) {
        showFieldError(pwdInput, document.getElementById("reg-password-error"), "Пароль должен быть от 6 символов");
        valid = false;
      }
      if (!valid) return;

      try {
        const res = await fetch(`${API_BASE}/api/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ full_name: fullName, email, password })
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || "Ошибка регистрации");
        }

        setAuthSession(data.token, data.user);

        if (alertBox) {
          alertBox.className = "alert-box alert-success";
          alertBox.textContent = "Регистрация успешна! Вход выполнен.";
          alertBox.style.display = "block";
        }
        setTimeout(() => {
          window.location.href = "applications.html";
        }, 900);
      } catch (err) {
        if (alertBox) {
          alertBox.className = "alert-box alert-warning";
          alertBox.textContent = err.message;
          alertBox.style.display = "block";
        }
      }
    });
  }
}

async function initApplicationsPage() {
  const form = document.getElementById("application-form");
  const tableBody = document.getElementById("applications-table-body");
  const statTotal = document.getElementById("stat-total");
  const statAvg = document.getElementById("stat-avg");

  if (!tableBody) return;

  const token = getAuthToken();
  const currentUser = getStoredUser();
  const authBanner = document.getElementById("application-auth-banner");
  const submitBtn = document.getElementById("application-submit-btn");
  const myAppsBadge = document.getElementById("my-apps-badge");
  const tableHeading = document.getElementById("table-heading");

  loadApplicationsSummary();

  if (!token || !currentUser) {
    if (authBanner) authBanner.style.display = "block";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Войдите для отправки заявления";
    }
    loadRecentApplications();
  } else {
    if (authBanner) authBanner.style.display = "none";
    if (myAppsBadge) myAppsBadge.style.display = "inline-block";
    if (tableHeading) tableHeading.textContent = `Заявления абитуриента: ${currentUser.full_name}`;
    
    const fioInput = document.getElementById("fio");
    const emailInput = document.getElementById("email");
    if (fioInput && !fioInput.value) fioInput.value = currentUser.full_name || "";
    if (emailInput && !emailInput.value) emailInput.value = currentUser.email || "";

    loadMyApplications(token);
  }

  if (form) {
    const alertBox = document.getElementById("application-alert");
    const fioInput = document.getElementById("fio");
    const emailInput = document.getElementById("email");
    const phoneInput = document.getElementById("phone");
    const progSelect = document.getElementById("prog");
    const pointsInput = document.getElementById("points");
    const noteInput = document.getElementById("note");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFieldErrors(form);
      if (alertBox) alertBox.style.display = "none";

      const tokenNow = getAuthToken();
      if (!tokenNow) {
        window.location.href = "auth.html";
        return;
      }

      let valid = true;
      const fio = fioInput.value.trim();
      const email = emailInput.value.trim();
      const phone = phoneInput.value.trim();
      const prog = progSelect.value;
      const points = parseInt(pointsInput.value.trim(), 10);
      const note = noteInput ? noteInput.value.trim() : "";

      if (fio.split(/\s+/).length < 2) {
        showFieldError(fioInput, document.getElementById("fio-error"), "Укажите фамилию и имя");
        valid = false;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showFieldError(emailInput, document.getElementById("email-error"), "Некорректный email");
        valid = false;
      }
      if (phone.replace(/\D/g, "").length < 10) {
        showFieldError(phoneInput, document.getElementById("phone-error"), "Телефон должен быть не менее 10 цифр");
        valid = false;
      }
      if (!prog) {
        showFieldError(progSelect, document.getElementById("prog-error"), "Выберите направление");
        valid = false;
      }
      if (isNaN(points) || points < 100 || points > 310) {
        showFieldError(pointsInput, document.getElementById("points-error"), "Баллы должны быть от 100 до 310");
        valid = false;
      }
      if (!valid) return;

      try {
        const res = await fetch(`${API_BASE}/api/applications`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${tokenNow}`
          },
          body: JSON.stringify({
            fio,
            email,
            phone,
            program_code: prog,
            points,
            note
          })
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || "Ошибка при сохранении заявки");
        }

        if (alertBox) {
          alertBox.className = "alert-box alert-success";
          alertBox.textContent = `Заявление #${data.application_id} успешно сохранено в базе данных!`;
          alertBox.style.display = "block";
        }

        phoneInput.value = "";
        progSelect.value = "";
        pointsInput.value = "";
        if (noteInput) noteInput.value = "";

        loadApplicationsSummary();
        loadMyApplications(tokenNow);
      } catch (err) {
        if (alertBox) {
          alertBox.className = "alert-box alert-warning";
          alertBox.textContent = err.message;
          alertBox.style.display = "block";
        }
      }
    });
  }

  async function loadApplicationsSummary() {
    try {
      const res = await fetch(`${API_BASE}/api/applications/summary`);
      if (!res.ok) return;
      const data = await res.json();
      if (statTotal) statTotal.textContent = data.total_applications;
      if (statAvg) statAvg.textContent = data.average_points;
    } catch (e) {
      console.warn("Сводка недоступна:", e);
    }
  }

  async function loadRecentApplications() {
    try {
      const res = await fetch(`${API_BASE}/api/applications/recent?limit=5`);
      if (!res.ok) throw new Error();
      const list = await res.json();
      renderApplicationsTable(list);
    } catch (e) {
      tableBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #64748b;">Нет данных</td></tr>`;
    }
  }

  async function loadMyApplications(tokenStr) {
    try {
      const res = await fetch(`${API_BASE}/api/applications/my`, {
        headers: { "Authorization": `Bearer ${tokenStr}` }
      });
      if (res.status === 401) {
        clearAuthSession();
        window.location.reload();
        return;
      }
      if (!res.ok) throw new Error();
      const list = await res.json();
      renderApplicationsTable(list);
    } catch (e) {
      tableBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #dc2626;">Ошибка загрузки ваших заявлений</td></tr>`;
    }
  }

  function renderApplicationsTable(list) {
    tableBody.innerHTML = "";
    if (list.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #64748b;">У вас пока нет поданных заявлений. Заполните форму слева.</td></tr>`;
      return;
    }

    list.forEach(app => {
      const row = document.createElement("tr");
      const statusClass = app.status === "Принято" ? "color: #059669; font-weight: bold;" : "color: #d97706;";
      row.innerHTML = `
        <td>#${app.id}</td>
        <td>${escapeHtml(app.fio)}</td>
        <td>${escapeHtml(app.program_code)}</td>
        <td>${app.points}</td>
        <td><span style="${statusClass}">${escapeHtml(app.status)}</span></td>
      `;
      tableBody.appendChild(row);
    });
  }
}

async function initCampusMap() {
  const mapElement = document.getElementById("campus-map");
  const statusElement = document.getElementById("map-status");
  if (!mapElement || !statusElement) return;

  const defaultCoords = {
    lat: 59.9162,
    lon: 30.3108,
    displayName: "Санкт-Петербург, ул. 1-я Красноармейская, 1/21 (БГТУ «ВОЕНМЕХ»)"
  };

  const queryAddress = "Санкт-Петербург 1-я Красноармейская 1";
  const apiUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(queryAddress)}&format=json&limit=1`;

  statusElement.textContent = "Загрузка карты корпуса...";
  statusElement.className = "map-status";

  let coords = defaultCoords;

  try {
    const response = await fetch(apiUrl, { headers: { "Accept": "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();

    if (Array.isArray(data) && data.length > 0) {
      coords = {
        lat: parseFloat(data[0].lat),
        lon: parseFloat(data[0].lon),
        displayName: data[0].display_name
      };
      statusElement.textContent = `Адрес найден: ${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`;
      statusElement.classList.add("alert-success");
    } else {
      throw new Error("Не найдено");
    }
  } catch (error) {
    statusElement.textContent = "Не удалось обновить геоданные по сети. Показано сохраненное расположение корпуса.";
    statusElement.classList.add("alert-warning");
  }

  if (typeof L !== "undefined") {
    try {
      const map = L.map("campus-map").setView([coords.lat, coords.lon], 16);
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);

      const marker = L.marker([coords.lat, coords.lon]).addTo(map);
      marker.bindPopup(`
        <strong>Кафедра Н2</strong><br>
        Инновационная инженерия и интеллектуальные системы<br>
        <em>БГТУ «ВОЕНМЕХ», ауд. 255</em>
      `).openPopup();
    } catch (e) {
      console.warn("Leaflet map error:", e);
    }
  }
}

function initContactForm() {
  const form = document.getElementById("contact-form");
  const alertBox = document.getElementById("contact-alert");
  if (!form) return;

  const nameInput = document.getElementById("c-name");
  const emailInput = document.getElementById("c-email");
  const msgInput = document.getElementById("c-msg");

  [nameInput, emailInput, msgInput].forEach(inp => {
    inp.addEventListener("input", () => {
      inp.classList.remove("input-invalid");
      const err = document.getElementById(`${inp.id}-error`);
      if (err) err.textContent = "";
      if (alertBox) alertBox.style.display = "none";
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let valid = true;
    const nameVal = nameInput.value.trim();
    const emailVal = emailInput.value.trim();
    const msgVal = msgInput.value.trim();

    if (nameVal.length < 2) {
      showFieldError(nameInput, document.getElementById("c-name-error"), "Имя от 2 символов");
      valid = false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      showFieldError(emailInput, document.getElementById("c-email-error"), "Некорректный email");
      valid = false;
    }
    if (msgVal.length < 8) {
      showFieldError(msgInput, document.getElementById("c-msg-error"), "Сообщение от 8 символов");
      valid = false;
    }
    if (!valid) return;

    form.reset();
    if (alertBox) {
      alertBox.className = "alert-box alert-success";
      alertBox.textContent = `Спасибо, ${nameVal}! Ваше обращение принято учебной частью кафедры Н2.`;
      alertBox.style.display = "block";
    }
  });
}

function showFieldError(inputEl, errorEl, message) {
  inputEl.classList.add("input-invalid");
  if (errorEl) errorEl.textContent = message;
}

function clearFieldErrors(formEl) {
  formEl.querySelectorAll(".input-invalid").forEach(el => el.classList.remove("input-invalid"));
  formEl.querySelectorAll(".field-error").forEach(el => el.textContent = "");
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str).replace(/[&<>'"]/g, tag => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[tag] || tag));
}
