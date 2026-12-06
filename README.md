# Сайт кафедры Н2 «Инновационная инженерия и интеллектуальные системы»
БГТУ «ВОЕНМЕХ» им. Д.Ф. Устинова

Веб-приложение кафедры, включающее информационные разделы, каталог преподавателей, расписание консультаций, интерактивную карту корпуса и личный кабинет абитуриента для подачи заявлений.

## Стек технологий
- **Клиентская часть:** HTML5, CSS3, JavaScript (ES6+), Leaflet.js
- **Серверная часть:** Python 3, FastAPI, Uvicorn
- **База данных:** SQLite 3
- **Аутентификация:** bcrypt, PyJWT

---

## Структура базы данных

База данных содержит 3 таблицы:

### Таблица `users`
Хранит учетные записи зарегистрированных пользователей.
- `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`) — идентификатор пользователя.
- `full_name` (`TEXT NOT NULL`) — ФИО.
- `email` (`TEXT UNIQUE NOT NULL`) — адрес электронной почты.
- `password_hash` (`TEXT NOT NULL`) — хеш пароля (bcrypt).
- `created_at` (`TEXT NOT NULL`) — дата и время регистрации.

### Таблица `teachers`
Каталог преподавательского состава кафедры.
- `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`) — идентификатор преподавателя.
- `short_name` (`TEXT NOT NULL`) — фамилия и инициалы.
- `full_name` (`TEXT NOT NULL`) — полное имя.
- `role_category` (`TEXT NOT NULL`) — категория для фильтра (`prof`, `doc`, `teach`).
- `title` (`TEXT NOT NULL`) — должность и звания.
- `degree` (`TEXT NOT NULL`) — ученая степень.
- `rank` (`TEXT NOT NULL`) — ученое звание.
- `experience` (`INTEGER NOT NULL`) — стаж работы (лет).
- `room` (`TEXT NOT NULL`) — аудитория.
- `email` (`TEXT NOT NULL`) — контактная почта.
- `bio` (`TEXT NOT NULL`) — краткая биография.
- `disciplines` (`TEXT NOT NULL`) — читаемые дисциплины.
- `consult_schedule` (`TEXT NOT NULL`) — график консультаций.
- `photo_url` (`TEXT NOT NULL`) — путь к изображению.

### Таблица `applications`
Заявления абитуриентов, привязанные к учетным записям.
- `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`) — номер заявления.
- `user_id` (`INTEGER NOT NULL`) — внешний ключ на `users(id)`.
- `fio` (`TEXT NOT NULL`) — ФИО заявителя.
- `email` (`TEXT NOT NULL`) — контактный email.
- `phone` (`TEXT NOT NULL`) — телефон.
- `program_code` (`TEXT NOT NULL`) — код направления.
- `points` (`INTEGER NOT NULL`) — сумма баллов ЕГЭ.
- `note` (`TEXT`) — примечание.
- `status` (`TEXT NOT NULL`) — статус заявления.
- `created_at` (`TEXT NOT NULL`) — время подачи.

---

## API эндпоинты

- `GET /api/teachers` — список преподавателей
- `GET /api/teachers/{id}` — подробные данные преподавателя по ID
- `POST /api/register` — регистрация нового пользователя
- `POST /api/login` — вход и получение JWT-токена
- `GET /api/me` — данные текущего пользователя (требует токен)
- `GET /api/applications/summary` — статистика заявлений (общее количество, средний балл)
- `GET /api/applications/recent` — список последних поданных заявлений
- `GET /api/applications/my` — заявления текущего пользователя (требует токен)
- `POST /api/applications` — подача заявления (требует токен)

---

## Запуск проекта

1. Установка зависимостей:
```bash
pip install -r requirements.txt
```

2. Запуск сервера:
```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

3. Открыть в браузере:
```
http://127.0.0.1:8000/
```

Документация Swagger доступна по адресу `http://127.0.0.1:8000/docs`.

Тестовая учетная запись:
- Email: `demo@student.ru`
- Пароль: `student123`
