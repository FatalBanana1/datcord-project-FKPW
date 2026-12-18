import os
import re
import secrets

from dotenv import load_dotenv

load_dotenv()
production = os.getenv("FLASK_ENV") == "production"
if production:
    if not os.getenv("SECRET_KEY") or not os.getenv("DATABASE_URL"):
        raise RuntimeError("Set SECRET_KEY and DATABASE_URL for production.")
    if not re.fullmatch(r"[a-z_][a-z0-9_]*", os.getenv("SCHEMA", "")):
        raise RuntimeError("Set SCHEMA to your PostgreSQL schema name.")


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY") or secrets.token_hex(32)
    SESSION_COOKIE_NAME = "datcord_session"
    SESSION_COOKIE_SECURE = production
    SESSION_COOKIE_SAMESITE = "Lax"
    MAX_CONTENT_LENGTH = 8 * 1024 * 1024
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_DATABASE_URI = re.sub(
        r"^postgres(ql)?://", "postgresql+psycopg://",
        os.getenv("DATABASE_URL") or "sqlite:///datcord.db",
    )
