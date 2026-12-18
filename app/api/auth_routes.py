from flask import Blueprint, abort
from flask_login import current_user, login_user, logout_user, login_required

from app.models import User, db, Server, ServerMember, Friendship
from app.forms import LoginForm, SignUpForm
from app.aws_s3_upload import profile_image
from .access import data

auth_routes = Blueprint("auth", __name__)


@auth_routes.get("/")
def authenticate():
    if current_user.is_authenticated:
        return current_user.to_dict()
    return {"errors": ["Unauthorized"]}


@auth_routes.post("/login")
def login():
    form = LoginForm()
    if not form.validate_on_submit():
        abort(401, "Email or password is incorrect.")
    login_user(form.user)
    return form.user.to_dict()


@auth_routes.post("/logout")
@login_required
def logout():
    logout_user()
    return {"message": "User logged out"}


@auth_routes.post("/signup")
def sign_up():
    form = SignUpForm()
    if not form.validate_on_submit():
        return {"errors": form.errors}, 400
    user = User(username=form.username.data, email=form.email.data,
                password=form.password.data, display_pic=profile_image(data(), "display_pic"))
    db.session.add(user)
    db.session.flush()
    welcome = Server.query.filter_by(id=9, name="Welcome to Datcord!", owner_id=17).first()
    if welcome and welcome.owner_id != user.id:
        db.session.add(ServerMember(user_id=user.id, server_id=welcome.id,
                                    nickname=user.username, role="member"))
        db.session.add(Friendship(user_id=user.id, friend_id=welcome.owner_id, role="friend"))
    db.session.commit()
    login_user(user)
    return user.to_dict(), 201


@auth_routes.put("/update_image")
@login_required
def update_profile_image():
    current_user.display_pic = profile_image(data(), "display_pic")
    db.session.commit()
    return current_user.to_dict()
