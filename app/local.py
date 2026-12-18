"""Prepare only a local SQLite database. Never seed an existing installation."""
from flask_migrate import upgrade
from . import app, db
from .models import User
from .seeds import populate

if __name__ == "__main__":
    with app.app_context():
        if db.engine.name != "sqlite" or app.config["SESSION_COOKIE_SECURE"]:
            raise SystemExit("The local launcher requires a development SQLite database.")
        upgrade()
        if not db.session.scalar(db.select(User.id).limit(1)):
            populate()
