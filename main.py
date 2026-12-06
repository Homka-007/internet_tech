import os
import re
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Depends, Header, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator

import database
import auth

@asynccontextmanager
async def lifespan(app: FastAPI):
    database.init_db()
    yield

app = FastAPI(
    title="Кафедра Н2 — Серверное приложение",
    description="API кафедры Н2 «Инновационная инженерия и интеллектуальные системы» (БГТУ «ВОЕНМЕХ»)",
    version="1.0.0",
    lifespan=lifespan
)

# Разрешаем CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# схемы валидации 
EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

class UserRegisterSchema(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: str
    password: str = Field(..., min_length=6, max_length=100)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        clean = v.strip().lower()
        if not EMAIL_REGEX.match(clean):
            raise ValueError("Некорректный формат адреса электронной почты")
        return clean

class UserLoginSchema(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        clean = v.strip().lower()
        if not EMAIL_REGEX.match(clean):
            raise ValueError("Некорректный формат адреса электронной почты")
        return clean

class ApplicationCreateSchema(BaseModel):
    fio: str = Field(..., min_length=3, max_length=150)
    email: str
    phone: str = Field(..., min_length=10, max_length=30)
    program_code: str = Field(..., min_length=4, max_length=20)
    points: int = Field(..., ge=100, le=310)
    note: Optional[str] = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        clean = v.strip().lower()
        if not EMAIL_REGEX.match(clean):
            raise ValueError("Некорректный формат адреса электронной почты")
        return clean

# проверка JWT)
def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Требуется авторизация (отсутствует или неверен заголовок Authorization)"
        )
    token = authorization.split(" ")[1]
    payload = auth.decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Срок действия сессии истек или токен недействителен"
        )
    
    user_id = int(payload.get("sub"))
    conn = database.get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, full_name, email, created_at FROM users WHERE id = ?;", (user_id,))
    user = cursor.fetchone()
    conn.close()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Пользователь не найден"
        )

    return {
        "id": user["id"],
        "full_name": user["full_name"],
        "email": user["email"],
        "created_at": user["created_at"]
    }

@app.get("/api/teachers")
def get_teachers():
    conn = database.get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, short_name, full_name, role_category, title, degree,
               rank, experience, room, email, photo_url
        FROM teachers
        ORDER BY id ASC;
    """)
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

@app.get("/api/teachers/{teacher_id}")
def get_teacher_by_id(teacher_id: int):
    conn = database.get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM teachers WHERE id = ?;", (teacher_id,))
    row = cursor.fetchone()
    conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Преподаватель с указанным ID не найден")
    return dict(row)

@app.post("/api/register", status_code=status.HTTP_201_CREATED)
def register_user(user_data: UserRegisterSchema):
    conn = database.get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT id FROM users WHERE email = ?;", (user_data.email,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="Пользователь с таким email уже зарегистрирован")

    pwd_hash = auth.hash_password(user_data.password)

    cursor.execute("""
        INSERT INTO users (full_name, email, password_hash)
        VALUES (?, ?, ?);
    """, (user_data.full_name.strip(), user_data.email, pwd_hash))
    conn.commit()
    new_user_id = cursor.lastrowid

    cursor.execute("SELECT created_at FROM users WHERE id = ?;", (new_user_id,))
    created_at = cursor.fetchone()["created_at"]
    conn.close()

    token = auth.create_access_token(new_user_id, user_data.email)
    return {
        "message": "Регистрация успешна",
        "token": token,
        "user": {
            "id": new_user_id,
            "full_name": user_data.full_name.strip(),
            "email": user_data.email,
            "created_at": created_at  
        }
    }

@app.post("/api/login")
def login_user(creds: UserLoginSchema):
    conn = database.get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, full_name, email, password_hash, created_at FROM users WHERE email = ?;", (creds.email,))
    user = cursor.fetchone()
    conn.close()

    if not user:
        raise HTTPException(status_code=401, detail="Неверный email или пароль")

    if not auth.verify_password(creds.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Неверный email или пароль")

    token = auth.create_access_token(user["id"], user["email"])
    return {
        "message": "Вход выполнен успешно",
        "token": token,
        "user": {
            "id": user["id"],
            "full_name": user["full_name"],
            "email": user["email"],
            "created_at": user["created_at"]
        }
    }

@app.get("/api/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return current_user

@app.get("/api/applications/summary")
def get_applications_summary():
    conn = database.get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) AS total_count, AVG(points) AS avg_points FROM applications;")
    row = cursor.fetchone()
    conn.close()

    total = row["total_count"] or 0
    avg_pts = round(row["avg_points"], 1) if row["avg_points"] is not None else 0.0

    return {
        "total_applications": total,
        "average_points": avg_pts,
        "budget_places": 35,
        "competition": round(total / 35, 2) if total > 0 else 0.0
    }

@app.get("/api/applications/recent")
def get_recent_applications(limit: int = 10):
    conn = database.get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, fio, program_code, points, status, created_at
        FROM applications
        ORDER BY id DESC
        LIMIT ?;
    """, (limit,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

@app.get("/api/applications/my")
def get_my_applications(current_user: dict = Depends(get_current_user)):
    conn = database.get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, fio, email, phone, program_code, points, note, status, created_at
        FROM applications
        WHERE user_id = ?
        ORDER BY id DESC;
    """, (current_user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

@app.post("/api/applications", status_code=status.HTTP_201_CREATED)
def create_application(app_data: ApplicationCreateSchema, current_user: dict = Depends(get_current_user)):
    conn = database.get_db()
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO applications (user_id, fio, email, phone, program_code, points, note, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'Рассмотрение');
    """, (
        current_user["id"],
        app_data.fio.strip(),
        app_data.email,
        app_data.phone.strip(),
        app_data.program_code,
        app_data.points,
        app_data.note.strip() if app_data.note else None
    ))
    conn.commit()
    new_app_id = cursor.lastrowid
    conn.close()

    return {
        "message": "Заявление успешно зарегистрировано в базе данных",
        "application_id": new_app_id,
        "status": "Рассмотрение"
    }

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Раздача статики assets
app.mount("/assets", StaticFiles(directory=os.path.join(BASE_DIR, "assets")), name="assets")

# Роуты для HTML страниц
@app.get("/")
def serve_index():
    return FileResponse(os.path.join(BASE_DIR, "index.html"))

@app.get("/{page_name}.html")
def serve_html_page(page_name: str):
    file_path = os.path.join(BASE_DIR, f"{page_name}.html")
    if os.path.isfile(file_path):
        return FileResponse(file_path)
    # Если файл не найден, отдаем 404.html
    not_found_path = os.path.join(BASE_DIR, "404.html")
    if os.path.isfile(not_found_path):
        return FileResponse(not_found_path, status_code=404)
    raise HTTPException(status_code=404, detail="Страница не найдена")
