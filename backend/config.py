import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy.engine import URL


BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR / ".env")


def _csv_set(value, default):
    source = value if value is not None else default
    return {item.strip().upper() for item in source.split(",") if item.strip()}


def _csv_list(value, default):
    source = value if value is not None else default
    return [item.strip() for item in source.split(",") if item.strip()]


def _env_bool(name, default=False):
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes"}


def _database_uri():
    if os.getenv("SMARTCAMPUS_ENV", "").strip().lower() == "development":
        return "sqlite:///smart-campus-dev.sqlite3"

    required = ("DB_USER", "DB_PASSWORD", "DB_NAME")
    missing = [key for key in required if not os.getenv(key)]
    if missing:
        raise RuntimeError(f"Missing required database settings: {', '.join(missing)}")

    return URL.create(
        "postgresql+psycopg2",
        username=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.environ["DB_NAME"],
    )


class Config:
    APP_ENV = os.getenv("SMARTCAMPUS_ENV", "production").strip().lower()
    SQLALCHEMY_DATABASE_URI = _database_uri()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    SECRET_KEY = os.getenv("FLASK_SECRET_KEY") or os.getenv("JWT_SECRET_KEY")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
    if not SECRET_KEY or not JWT_SECRET_KEY:
        raise RuntimeError("JWT_SECRET_KEY must be configured in the environment.")

    JWT_TOKEN_LOCATION = ["headers"]
    JWT_ACCESS_TOKEN_EXPIRES = 1800
    JWT_BLOCKLIST_ENABLED = True
    JWT_BLOCKLIST_TOKEN_CHECKS = ["access"]
    COE_FACULTY_IDS = _csv_set(
        os.getenv("COE_FACULTY_IDS"),
        "JAHECE,JASECE",
    )
    CORS_ORIGINS = _csv_list(
        os.getenv("CORS_ORIGINS"),
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    MAX_CONTENT_LENGTH = 1024 * 1024
    DEBUG = os.getenv("FLASK_DEBUG", "false").strip().lower() in {"1", "true", "yes"}
    STUDENT_ACTIVATION_OTP_ENABLED = _env_bool(
        "STUDENT_ACTIVATION_OTP_ENABLED"
    )
    STUDENT_ACTIVATION_SMTP_HOST = os.getenv("STUDENT_ACTIVATION_SMTP_HOST")
    STUDENT_ACTIVATION_SMTP_PORT = int(
        os.getenv("STUDENT_ACTIVATION_SMTP_PORT", "587")
    )
    STUDENT_ACTIVATION_SMTP_USERNAME = os.getenv(
        "STUDENT_ACTIVATION_SMTP_USERNAME"
    )
    STUDENT_ACTIVATION_SMTP_PASSWORD = os.getenv(
        "STUDENT_ACTIVATION_SMTP_PASSWORD"
    )
    STUDENT_ACTIVATION_SMTP_FROM = os.getenv(
        "STUDENT_ACTIVATION_SMTP_FROM"
    )
