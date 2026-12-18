from .db import db, environment, SCHEMA, add_prefix_for_prod
from werkzeug.security import generate_password_hash, check_password_hash
from flask_login import UserMixin
from .db import utc_now


class User(db.Model, UserMixin):
    __tablename__ = "users_table"

    if environment == "production":
        __table_args__ = {"schema": SCHEMA}

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(40), nullable=False, unique=True)
    email = db.Column(db.String(255), nullable=False, unique=True)
    hashed_password = db.Column(db.String(255), nullable=False)
    display_pic = db.Column(
        db.String,
        nullable=False,
        default="",
    )
    theme = db.Column(db.String, nullable=False, default="dark")
    mootro = db.Column(db.String, nullable=False, default="regular")
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)
    updated_at = db.Column(
        db.DateTime, default=utc_now, onupdate=utc_now, nullable=False
    )

    servers = db.relationship("Server", back_populates="owner")
    server_memberships = db.relationship(
        "ServerMember", back_populates="user", cascade="all, delete-orphan"
    )

    @property
    def password(self):
        return self.hashed_password

    @password.setter
    def password(self, password):
        self.hashed_password = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password, password)

    def public_profile(self):
        return {"id": self.id, "username": self.username, "display_pic": self.display_pic}

    def to_dict(self):
        return {
            **self.public_profile(),
            "email": self.email,
            "theme": self.theme,
            "mootro": self.mootro,
            "created_at": self.created_at,
        }
