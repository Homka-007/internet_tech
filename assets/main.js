/**
 * ============================================================================
 * Кафедра Н2 «Инновационная инженерия и интеллектуальные системы»
 * БГТУ «ВОЕНМЕХ» им. Д.Ф. Устинова
 * 
 * Скрипты интерактивности (Практическая работа № 2)
 * 1. Внешний API: геокодирование адреса корпуса через Nominatim OSM + Leaflet
 * 2. Интерактивная форма обратной связи с проверкой полей (contacts.html)
 * 3. Фильтрация и сортировка преподавателей без перезагрузки (teachers.html)
 * 4. Форма подачи заявки абитуриента и живое обновление сводки (applications.html)
 * ============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  initCampusMap();
  initContactForm();
  initTeacherFilter();
  initApplicationForm();
});

/* ============================================================================
   1. ВНЕШНИЙ API: Интерактивная карта корпуса (Nominatim OSM API + Leaflet)
   ============================================================================ */
async function initCampusMap() {
  const mapElement = document.getElementById('campus-map');
  const statusElement = document.getElementById('map-status');

  // Если на текущей странице нет контейнера карты, выходим
  if (!mapElement || !statusElement) return;

  // Резервные координаты Главного корпуса Военмеха (ул. 1-я Красноармейская, 1/21)
  const defaultCoords = {
    lat: 59.9162,
    lon: 30.3108,
    displayName: 'Санкт-Петербург, ул. 1-я Красноармейская, 1/21 (БГТУ «ВОЕНМЕХ»)'
  };

  // Адрес кафедры для геокодирования
  const queryAddress = 'Санкт-Петербург 1-я Красноармейская 1';
  const apiUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(queryAddress)}&format=json&limit=1`;

  // Состояние 1: Загрузка
  statusElement.textContent = 'Загрузка координат корпуса через Nominatim OpenStreetMap API...';
  statusElement.className = 'map-status';

  let coords = defaultCoords;
  let isApiSuccess = false;

  try {
    // Асинхронный запрос через fetch к открытому источнику данных
    const response = await fetch(apiUrl, {
      headers: {
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Ошибка HTTP: ${response.status}`);
    }

    const data = await response.json();

    if (Array.isArray(data) && data.length > 0) {
      coords = {
        lat: parseFloat(data[0].lat),
        lon: parseFloat(data[0].lon),
        displayName: data[0].display_name
      };
      isApiSuccess = true;
    } else {
      throw new Error('Координаты по указанному адресу не найдены');
    }

    // Состояние 2: Успешное получение данных из сети
    statusElement.textContent = `Координаты успешно получены из сети: ${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`;
    statusElement.classList.add('alert-success');
  } catch (error) {
    // Состояние 3: Обработка сбоя сети (например, оффлайн режим)
    console.warn('API геокодирования недоступен, используется резервное позиционирование:', error);
    statusElement.textContent = 'Связь с сервисом геокодирования отсутствует (офлайн/ошибка). Отображена резервная метка кафедры.';
    statusElement.classList.add('alert-warning');
  }

  // Рендеринг карты Leaflet (если библиотека загрузилась)
  if (typeof L !== 'undefined') {
    try {
      const map = L.map('campus-map').setView([coords.lat, coords.lon], 16);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);

      const marker = L.marker([coords.lat, coords.lon]).addTo(map);
      marker.bindPopup(`
        <strong>Кафедра Н2</strong><br>
        Инновационная инженерия и интеллектуальные системы<br>
        <em>БГТУ «ВОЕНМЕХ», ауд. 255</em>
      `).openPopup();
    } catch (mapInitErr) {
      console.error('Ошибка инициализации Leaflet:', mapInitErr);
      mapElement.innerHTML = `
        <div style="padding: 20px; text-align: center; color: #475569;">
          <strong>БГТУ «ВОЕНМЕХ» им. Д.Ф. Устинова</strong><br>
          г. Санкт-Петербург, 1-я Красноармейская ул., 1/21, Главный корпус, ауд. 255
        </div>
      `;
    }
  }
}

/* ============================================================================
   2. ФОРМА ОБРАТНОЙ СВЯЗИ (contacts.html)
   ============================================================================ */
function initContactForm() {
  const form = document.getElementById('contact-form');
  const alertBox = document.getElementById('contact-alert');

  if (!form) return;

  const nameInput = document.getElementById('c-name');
  const emailInput = document.getElementById('c-email');
  const msgInput = document.getElementById('c-msg');

  const nameError = document.getElementById('c-name-error');
  const emailError = document.getElementById('c-email-error');
  const msgError = document.getElementById('c-msg-error');

  // Очистка ошибки при начале ввода
  [nameInput, emailInput, msgInput].forEach(input => {
    input.addEventListener('input', () => {
      input.classList.remove('input-invalid');
      const errSpan = document.getElementById(`${input.id}-error`);
      if (errSpan) errSpan.textContent = '';
      if (alertBox) alertBox.style.display = 'none';
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault(); // Запрещаем стандартную отправку и перезагрузку страницы

    let isValid = true;

    // 1. Проверка имени
    const nameVal = nameInput.value.trim();
    if (!nameVal) {
      showFieldError(nameInput, nameError, 'Пожалуйста, укажите ваше имя');
      isValid = false;
    } else if (nameVal.length < 2) {
      showFieldError(nameInput, nameError, 'Имя должно содержать не менее 2 символов');
      isValid = false;
    }

    // 2. Проверка email
    const emailVal = emailInput.value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailVal) {
      showFieldError(emailInput, emailError, 'Пожалуйста, введите адрес электронной почты');
      isValid = false;
    } else if (!emailRegex.test(emailVal)) {
      showFieldError(emailInput, emailError, 'Введите корректный email (например, ivan@mail.ru)');
      isValid = false;
    }

    // 3. Проверка сообщения
    const msgVal = msgInput.value.trim();
    if (!msgVal) {
      showFieldError(msgInput, msgError, 'Пожалуйста, напишите текст вашего сообщения');
      isValid = false;
    } else if (msgVal.length < 8) {
      showFieldError(msgInput, msgError, 'Сообщение слишком короткое (минимум 8 символов)');
      isValid = false;
    }

    if (!isValid) return;

    // Успешная валидация
    form.reset();
    if (alertBox) {
      alertBox.className = 'alert-box alert-success';
      alertBox.textContent = `Спасибо, ${nameVal}! Ваше обращение успешно зарегистрировано в учебной части кафедры Н2.`;
      alertBox.style.display = 'block';
    }
  });
}

/* ============================================================================
   3. ФИЛЬТРАЦИЯ И СОРТИРОВКА ПРЕПОДАВАТЕЛЕЙ (teachers.html)
   ============================================================================ */
function initTeacherFilter() {
  const filterForm = document.getElementById('teacher-filter-form');
  const container = document.getElementById('teachers-container');

  if (!filterForm || !container) return;

  const degreeSelect = document.getElementById('degree-select');
  const sortSelect = document.getElementById('sort-select');
  const resetBtn = document.getElementById('reset-filter-btn');

  // Сохраняем карточки
  const originalCards = Array.from(container.querySelectorAll('.teacher-card'));

  function applyFilterAndSort() {
    const selectedDegree = degreeSelect.value;
    const selectedSort = sortSelect.value;

    let visibleCards = originalCards.filter(card => {
      const role = card.getAttribute('data-role');
      if (selectedDegree === 'all') return true;
      return role === selectedDegree;
    });

    // Сортировка
    visibleCards.sort((a, b) => {
      if (selectedSort === 'name-asc') {
        const nameA = a.getAttribute('data-name') || '';
        const nameB = b.getAttribute('data-name') || '';
        return nameA.localeCompare(nameB, 'ru');
      } else if (selectedSort === 'name-desc') {
        const nameA = a.getAttribute('data-name') || '';
        const nameB = b.getAttribute('data-name') || '';
        return nameB.localeCompare(nameA, 'ru');
      } else if (selectedSort === 'exp') {
        const expA = parseInt(a.getAttribute('data-exp') || '0', 10);
        const expB = parseInt(b.getAttribute('data-exp') || '0', 10);
        return expB - expA; // От большего к меньшему
      }
      return 0;
    });

    // Обновляем DOM
    container.innerHTML = '';

    // Удаляем предыдущую заглушку, если была
    const oldEmpty = document.getElementById('empty-filter-notice');
    if (oldEmpty) oldEmpty.remove();

    if (visibleCards.length === 0) {
      const emptyNotice = document.createElement('div');
      emptyNotice.id = 'empty-filter-notice';
      emptyNotice.className = 'empty-filter-msg';
      emptyNotice.textContent = 'По выбранному фильтру преподавателей не найдено.';
      container.appendChild(emptyNotice);
    } else {
      visibleCards.forEach(card => {
        card.style.display = 'flex';
        container.appendChild(card);
      });
    }
  }

  degreeSelect.addEventListener('change', applyFilterAndSort);
  sortSelect.addEventListener('change', applyFilterAndSort);

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      degreeSelect.value = 'all';
      sortSelect.value = 'name-asc';
      applyFilterAndSort();
    });
  }
}

/* ============================================================================
   4. ФОРМА ЗАЯВКИ АБИТУРИЕНТА И ЖИВАЯ СВОДКА (applications.html)
   ============================================================================ */
function initApplicationForm() {
  const form = document.getElementById('application-form');
  const alertBox = document.getElementById('application-alert');
  const tableBody = document.getElementById('applications-table-body');
  const statTotal = document.getElementById('stat-total');
  const statAvg = document.getElementById('stat-avg');

  if (!form || !tableBody) return;

  const fioInput = document.getElementById('fio');
  const emailInput = document.getElementById('email');
  const phoneInput = document.getElementById('phone');
  const progSelect = document.getElementById('prog');
  const pointsInput = document.getElementById('points');

  const fioError = document.getElementById('fio-error');
  const emailError = document.getElementById('email-error');
  const phoneError = document.getElementById('phone-error');
  const progError = document.getElementById('prog-error');
  const pointsError = document.getElementById('points-error');

  // Очистка ошибок при вводе
  [fioInput, emailInput, phoneInput, progSelect, pointsInput].forEach(field => {
    field.addEventListener('input', () => {
      field.classList.remove('input-invalid');
      const errSpan = document.getElementById(`${field.id}-error`);
      if (errSpan) errSpan.textContent = '';
      if (alertBox) alertBox.style.display = 'none';
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    let isValid = true;

    // 1. Проверка ФИО (не менее 2 слов)
    const fioVal = fioInput.value.trim();
    const fioWords = fioVal.split(/\s+/).filter(Boolean);
    if (!fioVal) {
      showFieldError(fioInput, fioError, 'Укажите фамилию, имя и отчество');
      isValid = false;
    } else if (fioWords.length < 2) {
      showFieldError(fioInput, fioError, 'Введите как минимум фамилию и имя через пробел');
      isValid = false;
    }

    // 2. Проверка email
    const emailVal = emailInput.value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailVal) {
      showFieldError(emailInput, emailError, 'Укажите адрес электронной почты');
      isValid = false;
    } else if (!emailRegex.test(emailVal)) {
      showFieldError(emailInput, emailError, 'Неверный формат email (пример: petrov@mail.ru)');
      isValid = false;
    }

    // 3. Проверка телефона
    const phoneVal = phoneInput.value.trim();
    const phoneDigits = phoneVal.replace(/\D/g, '');
    if (!phoneVal) {
      showFieldError(phoneInput, phoneError, 'Укажите контактный номер телефона');
      isValid = false;
    } else if (phoneDigits.length < 10) {
      showFieldError(phoneInput, phoneError, 'Номер должен содержать не менее 10 цифр');
      isValid = false;
    }

    // 4. Проверка направления
    const progVal = progSelect.value;
    if (!progVal) {
      showFieldError(progSelect, progError, 'Пожалуйста, выберите направление подготовки');
      isValid = false;
    }

    // 5. Проверка баллов ЕГЭ (100 - 310)
    const pointsNum = parseInt(pointsInput.value.trim(), 10);
    if (isNaN(pointsNum)) {
      showFieldError(pointsInput, pointsError, 'Введите сумму баллов');
      isValid = false;
    } else if (pointsNum < 100 || pointsNum > 310) {
      showFieldError(pointsInput, pointsError, 'Баллы должны быть в диапазоне от 100 до 310');
      isValid = false;
    }

    if (!isValid) return;

    // Вставка новой строки в таблицу (DOM)
    const currentTotal = parseInt(statTotal ? statTotal.textContent : '48', 10);
    const newNumber = currentTotal + 1;

    // Формируем фамилию с инициалами (например "Сидоров А. И.")
    const shortName = formatShortName(fioWords);

    const newRow = document.createElement('tr');
    newRow.className = 'row-new';
    newRow.innerHTML = `
      <td>#${newNumber}</td>
      <td>${escapeHtml(shortName)}</td>
      <td>${escapeHtml(progVal)}</td>
      <td>${pointsNum}</td>
      <td><span style="color: #2563eb; font-weight: bold;">Новая</span></td>
    `;

    // Добавляем на первое место в таблице
    tableBody.insertBefore(newRow, tableBody.firstChild);

    // Удаляем подсветку через 2 секунды
    setTimeout(() => {
      newRow.classList.remove('row-new');
    }, 2000);

    // Обновляем сводку показателей
    if (statTotal) {
      statTotal.textContent = String(newNumber);
    }

    if (statAvg) {
      // Пересчитываем средний балл
      const currentAvg = parseFloat(statAvg.textContent) || 246;
      const newAvg = ((currentAvg * currentTotal) + pointsNum) / newNumber;
      statAvg.textContent = newAvg.toFixed(1);
    }

    // Сброс формы и уведомление
    form.reset();

    if (alertBox) {
      alertBox.className = 'alert-box alert-success';
      alertBox.textContent = `Заявление #${newNumber} на направление ${progVal} успешно зарегистрировано! Данные добавлены в сводку.`;
      alertBox.style.display = 'block';
    }
  });
}

/* ============================================================================
   Вспомогательные утилиты
   ============================================================================ */
function showFieldError(inputEl, errorEl, message) {
  inputEl.classList.add('input-invalid');
  if (errorEl) {
    errorEl.textContent = message;
  }
}

function formatShortName(words) {
  if (words.length === 1) return words[0];
  const last = words[0];
  const first = words[1] ? ` ${words[1][0]}.` : '';
  const middle = words[2] ? ` ${words[2][0]}.` : '';
  return `${last}${first}${middle}`;
}

function escapeHtml(str) {
  return str.replace(/[&<>'"]/g, tag => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[tag] || tag));
}
