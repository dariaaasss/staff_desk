import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    jwt_secret: str
    admin_name: str
    admin_email: str
    admin_password: str
    cors_allowed_origin: str
    static_dir: str


def load_settings() -> Settings:
    database_url = os.getenv("DATABASE_URL", "")
    jwt_secret = os.getenv("JWT_SECRET", "")
    if not database_url:
        raise RuntimeError("DATABASE_URL is required")
    if not jwt_secret:
        raise RuntimeError("JWT_SECRET is required")
    return Settings(
        database_url=database_url,
        jwt_secret=jwt_secret,
        admin_name=os.getenv("ADMIN_NAME", "Administrator"),
        admin_email=os.getenv("ADMIN_EMAIL", "admin@example.com"),
        admin_password=os.getenv("ADMIN_PASSWORD", "admin12345"),
        cors_allowed_origin=os.getenv("CORS_ALLOWED_ORIGIN", "http://localhost:5173"),
        static_dir=os.getenv("STATIC_DIR", ""),
    )
