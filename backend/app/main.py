from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

import jwt
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg import errors

from . import database
from .config import load_settings
from .schemas import (
    AuditOut,
    DepartmentOut,
    EmployeeIn,
    EmployeeOut,
    LoginIn,
    LoginOut,
    PositionOut,
    RegisterIn,
    RequestStatusIn,
    StaffRequestIn,
    StaffRequestOut,
    TransferIn,
    UserOut,
)
from .security import create_token, hash_password, parse_token, verify_password

settings = load_settings()
bearer = HTTPBearer(auto_error=False)


@asynccontextmanager
async def lifespan(_: FastAPI):
    database.open_pool(settings.database_url)
    database.migrate()
    ensure_admin()
    yield
    database.close_pool()


app = FastAPI(title="StaffDesk API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.cors_allowed_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type"],
)


def fetch_one(sql: str, params: tuple = ()):
    with database.get_pool().connection() as conn:
        return conn.execute(sql, params).fetchone()


def fetch_all(sql: str, params: tuple = ()):
    with database.get_pool().connection() as conn:
        return list(conn.execute(sql, params).fetchall())


def normalize_email(email: str) -> str:
    return email.strip().lower()


def ensure_admin() -> None:
    if not settings.admin_email:
        return
    password_hash = hash_password(settings.admin_password)
    with database.get_pool().connection() as conn:
        conn.execute(
            """
            INSERT INTO users(name, email, password_hash, role)
            VALUES (%s, %s, %s, 'admin')
            ON CONFLICT (email) DO UPDATE
            SET name = EXCLUDED.name,
                password_hash = EXCLUDED.password_hash,
                role = 'admin'
            """,
            (settings.admin_name.strip(), normalize_email(settings.admin_email), password_hash),
        )


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> dict:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="authentication required")
    try:
        claims = parse_token(credentials.credentials, settings.jwt_secret)
        user_id = int(claims["user_id"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid token")
    user = fetch_one(
        "SELECT id, name, email, age, role, created_at, updated_at FROM users WHERE id = %s",
        (user_id,),
    )
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid token")
    return user


def admin_user(user: Annotated[dict, Depends(current_user)]) -> dict:
    if user["role"] != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="admin role required")
    return user


def current_employee(user_id: int) -> dict:
    employee = fetch_one(
        "SELECT * FROM v_public_employees WHERE user_id = %s AND status = 'active'",
        (user_id,),
    )
    if employee is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="employee profile is not active")
    return employee


def request_by_id(request_id: int) -> dict:
    item = fetch_one("SELECT * FROM v_employee_requests WHERE id = %s", (request_id,))
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="request not found")
    return item


def employee_by_id(employee_id: int, include_salary: bool = False) -> dict:
    if include_salary:
        row = fetch_one(
            """
            SELECT v.*, e.salary
            FROM v_public_employees v
            JOIN employees e ON e.id = v.id
            WHERE v.id = %s
            """,
            (employee_id,),
        )
    else:
        row = fetch_one("SELECT * FROM v_public_employees WHERE id = %s", (employee_id,))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="employee not found")
    return row


@app.get("/healthz")
def health():
    return {"status": "ok"}


@app.post("/api/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(input: RegisterIn):
    email = normalize_email(str(input.email))
    try:
        with database.get_pool().connection() as conn:
            with conn.transaction():
                user = conn.execute(
                    """
                    INSERT INTO users(name, email, password_hash, age)
                    VALUES (%s, %s, %s, %s)
                    RETURNING id, name, email, age, role, created_at, updated_at
                    """,
                    (input.name.strip(), email, hash_password(input.password), input.age),
                ).fetchone()
                department = conn.execute("SELECT id FROM departments WHERE slug = 'administration'").fetchone()
                position = conn.execute("SELECT id FROM positions WHERE slug = 'employee'").fetchone()
                conn.execute(
                    """
                    INSERT INTO employees(user_id, department_id, position_id, full_name, email, hire_date)
                    VALUES (%s, %s, %s, %s, %s, current_date)
                    """,
                    (user["id"], department["id"], position["id"], input.name.strip(), email),
                )
                return user
    except errors.UniqueViolation:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="email is already registered")


@app.get("/api/users", response_model=list[UserOut])
def users():
    return fetch_all("SELECT id, name, email, age, role, created_at, updated_at FROM users ORDER BY id")


@app.get("/api/users/{user_id}", response_model=UserOut)
def user(user_id: int):
    row = fetch_one("SELECT id, name, email, age, role, created_at, updated_at FROM users WHERE id = %s", (user_id,))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="user not found")
    return row


@app.post("/api/auth/login", response_model=LoginOut)
def login(input: LoginIn):
    row = fetch_one(
        "SELECT id, name, email, age, role, created_at, updated_at, password_hash FROM users WHERE email = %s",
        (normalize_email(str(input.email)),),
    )
    if row is None or not verify_password(input.password, row["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid email or password")
    user = {key: row[key] for key in ("id", "name", "email", "age", "role", "created_at", "updated_at")}
    return {"token": create_token(row["id"], row["role"], settings.jwt_secret), "user": user}


@app.get("/api/me", response_model=UserOut)
def me(user: Annotated[dict, Depends(current_user)]):
    return user


@app.get("/api/departments", response_model=list[DepartmentOut])
def departments():
    return fetch_all("SELECT id, slug, name, description FROM departments ORDER BY name")


@app.get("/api/positions", response_model=list[PositionOut])
def positions():
    return fetch_all("SELECT id, slug, title, grade, description FROM positions ORDER BY id")


@app.get("/api/employees", response_model=list[EmployeeOut])
def employees(q: str = "", department: str = "", position: str = ""):
    return fetch_all(
        """
        SELECT *
        FROM fn_search_employees(%s)
        WHERE (%s = '' OR department_slug = %s)
          AND (%s = '' OR position_slug = %s)
          AND status = 'active'
        ORDER BY full_name
        """,
        (q.strip(), department.strip(), department.strip(), position.strip(), position.strip()),
    )


@app.get("/api/employees/{employee_id}", response_model=EmployeeOut)
def employee(employee_id: int):
    return employee_by_id(employee_id)


@app.get("/api/requests", response_model=list[StaffRequestOut])
def my_requests(user: Annotated[dict, Depends(current_user)]):
    employee = current_employee(user["id"])
    return fetch_all(
        "SELECT * FROM v_employee_requests WHERE employee_id = %s ORDER BY updated_at DESC, id DESC",
        (employee["id"],),
    )


@app.post("/api/requests", response_model=StaffRequestOut, status_code=status.HTTP_201_CREATED)
def create_request(input: StaffRequestIn, user: Annotated[dict, Depends(current_user)]):
    if input.date_to < input.date_from:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="date_to must be greater than date_from")
    employee = current_employee(user["id"])
    with database.get_pool().connection() as conn:
        request_id = conn.execute(
            """
            INSERT INTO staff_requests(employee_id, kind, date_from, date_to, reason)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id
            """,
            (employee["id"], input.kind, input.date_from, input.date_to, input.reason.strip()),
        ).fetchone()["id"]
    return request_by_id(request_id)


@app.get("/api/admin/employees", response_model=list[EmployeeOut])
def admin_employees(_: Annotated[dict, Depends(admin_user)]):
    return fetch_all(
        """
        SELECT v.*, e.salary
        FROM v_public_employees v
        JOIN employees e ON e.id = v.id
        ORDER BY v.status, v.full_name
        """
    )


@app.post("/api/admin/employees", response_model=EmployeeOut, status_code=status.HTTP_201_CREATED)
def admin_create_employee(input: EmployeeIn, user: Annotated[dict, Depends(admin_user)]):
    try:
        with database.get_pool().connection() as conn:
            employee_id = conn.execute(
                """
                INSERT INTO employees(department_id, position_id, full_name, email, phone, hire_date, salary, created_by, updated_by)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id
                """,
                (
                    input.department_id,
                    input.position_id,
                    input.full_name.strip(),
                    normalize_email(str(input.email)),
                    input.phone.strip(),
                    input.hire_date,
                    input.salary,
                    user["id"],
                    user["id"],
                ),
            ).fetchone()["id"]
        return employee_by_id(employee_id, include_salary=True)
    except errors.UniqueViolation:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="employee email must be unique")
    except errors.ForeignKeyViolation:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="department or position not found")


@app.put("/api/admin/employees/{employee_id}", response_model=EmployeeOut)
def admin_update_employee(employee_id: int, input: EmployeeIn, user: Annotated[dict, Depends(admin_user)]):
    try:
        with database.get_pool().connection() as conn:
            result = conn.execute(
                """
                UPDATE employees
                SET department_id = %s, position_id = %s, full_name = %s, email = %s,
                    phone = %s, hire_date = %s, salary = %s, updated_by = %s
                WHERE id = %s
                """,
                (
                    input.department_id,
                    input.position_id,
                    input.full_name.strip(),
                    normalize_email(str(input.email)),
                    input.phone.strip(),
                    input.hire_date,
                    input.salary,
                    user["id"],
                    employee_id,
                ),
            )
            if result.rowcount == 0:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="employee not found")
        return employee_by_id(employee_id, include_salary=True)
    except errors.UniqueViolation:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="employee email must be unique")
    except errors.ForeignKeyViolation:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="department or position not found")


@app.post("/api/admin/employees/{employee_id}/transfer", status_code=status.HTTP_204_NO_CONTENT)
def admin_transfer_employee(employee_id: int, input: TransferIn, user: Annotated[dict, Depends(admin_user)]):
    with database.get_pool().connection() as conn:
        conn.execute(
            "CALL sp_transfer_employee(%s, %s, %s, %s)",
            (employee_id, input.department_id, input.position_id, user["id"]),
        )


@app.delete("/api/admin/employees/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_deactivate_employee(employee_id: int, user: Annotated[dict, Depends(admin_user)]):
    with database.get_pool().connection() as conn:
        conn.execute("CALL sp_deactivate_employee(%s, %s)", (employee_id, user["id"]))


@app.get("/api/admin/requests", response_model=list[StaffRequestOut])
def admin_requests(_: Annotated[dict, Depends(admin_user)]):
    return fetch_all("SELECT * FROM v_employee_requests ORDER BY status, updated_at DESC, id DESC")


@app.patch("/api/admin/requests/{request_id}/status", response_model=StaffRequestOut)
def admin_set_request_status(request_id: int, input: RequestStatusIn, user: Annotated[dict, Depends(admin_user)]):
    with database.get_pool().connection() as conn:
        conn.execute(
            "CALL sp_set_request_status(%s, %s::request_status, %s, %s)",
            (request_id, input.status, input.decision_comment.strip(), user["id"]),
        )
    return request_by_id(request_id)


@app.get("/api/admin/audit", response_model=list[AuditOut])
def admin_audit(_: Annotated[dict, Depends(admin_user)]):
    return fetch_all(
        """
        SELECT id, actor_id, entity_type, entity_id, action, payload, created_at
        FROM audit_log
        ORDER BY created_at DESC, id DESC
        LIMIT 200
        """
    )


@app.get("/{full_path:path}", include_in_schema=False)
def spa(full_path: str, request: Request):
    static_dir = Path(settings.static_dir)
    if not settings.static_dir or not static_dir.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="frontend is not built")
    requested = static_dir / full_path
    if full_path and requested.is_file():
        return FileResponse(requested)
    index = static_dir / "index.html"
    if index.exists():
        return FileResponse(index)
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="frontend is not built")
