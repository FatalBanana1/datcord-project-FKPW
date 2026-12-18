from flask import Blueprint, abort
from flask_login import login_required, current_user

from app.models import User, db
from .access import data

user_routes = Blueprint("users", __name__)


@user_routes.get("/")
@login_required
def users():
    return {"users": [user.public_profile() for user in User.query.order_by(User.username)]}


@user_routes.get("/<int:id>")
@login_required
def user(id):
    return db.get_or_404(User, id).public_profile()


@user_routes.put("/<int:id>")
@login_required
def user_theme(id):
    if id != current_user.id:
        abort(403)
    theme = data().get("theme")
    if theme not in ("dark", "light", "purple"):
        abort(400, "Unknown theme.")
    if theme != "dark" and current_user.mootro != "mootro":
        abort(403, "Join Mootro to unlock extra themes.")
    current_user.theme = theme
    db.session.commit()
    return current_user.to_dict()


@user_routes.put("/<int:id>/mootro")
@login_required
def user_mootro(id):
    if id != current_user.id:
        abort(403)
    value = data().get("mootro")
    if value not in ("regular", "mootro"):
        abort(400)
    current_user.mootro = value
    if value == "regular":
        current_user.theme = "dark"
    db.session.commit()
    return current_user.to_dict()
