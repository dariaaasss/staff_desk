from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, EmailStr, Field

Role = Literal["user", "admin"]
EmployeeStatus = Literal["active", "inactive"]
RequestKind = Literal["vacation", "sick_leave", "business_trip", "remote_work"]
RequestStatus = Literal["pending", "approved", "rejected"]


class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    age: int | None = None
    role: Role
    created_at: datetime
    updated_at: datetime


class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=120)
    age: int | None = Field(default=None, ge=1, le=150)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=120)


class LoginOut(BaseModel):
    token: str
    user: UserOut


class DepartmentOut(BaseModel):
    id: int
    slug: str
    name: str
    description: str


class PositionOut(BaseModel):
    id: int
    slug: str
    title: str
    grade: str
    description: str


class EmployeeOut(BaseModel):
    id: int
    user_id: int | None = None
    department_id: int
    department_slug: str
    department_name: str
    position_id: int
    position_slug: str
    position_title: str
    full_name: str
    email: EmailStr
    phone: str
    hire_date: date
    salary: Decimal | None = None
    status: EmployeeStatus
    active_requests: int = 0
    created_at: datetime | None = None
    updated_at: datetime | None = None


class EmployeeIn(BaseModel):
    department_id: int
    position_id: int
    full_name: str = Field(min_length=1, max_length=160)
    email: EmailStr
    phone: str = Field(default="", max_length=40)
    hire_date: date
    salary: Decimal | None = Field(default=None, ge=0)


class TransferIn(BaseModel):
    department_id: int
    position_id: int


class StaffRequestOut(BaseModel):
    id: int
    employee_id: int
    employee_name: str
    department_name: str
    position_title: str
    kind: RequestKind
    date_from: date
    date_to: date
    reason: str
    status: RequestStatus
    decision_comment: str
    decided_by: int | None = None
    created_at: datetime
    updated_at: datetime


class StaffRequestIn(BaseModel):
    kind: RequestKind
    date_from: date
    date_to: date
    reason: str = Field(min_length=1, max_length=500)


class RequestStatusIn(BaseModel):
    status: RequestStatus
    decision_comment: str = Field(default="", max_length=500)


class AuditOut(BaseModel):
    id: int
    actor_id: int | None = None
    entity_type: str
    entity_id: int | None = None
    action: str
    payload: dict
    created_at: datetime
