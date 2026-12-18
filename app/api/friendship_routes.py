from flask import Blueprint, abort
from flask_login import login_required, current_user

from app.models import db, Friendship, User, DirectMessage
from app.socket import notify
from .access import data, between, friendship

friendship_routes = Blueprint("friendships", __name__)


@friendship_routes.get("/")
@login_required
def all_friends():
    uid = current_user.id
    rows = Friendship.query.filter((Friendship.user_id == uid) | (Friendship.friend_id == uid))
    ids = {r.friend_id if r.user_id == uid else r.user_id for r in rows}
    people = User.query.filter(User.id.in_(ids)).order_by(User.username)
    return {"friendships": [person.public_profile() for person in people]}


@friendship_routes.post("/")
@login_required
def add_friend():
    other = data().get("memberId")
    if type(other) is not int or other == current_user.id:
        abort(400, "Choose another person.")
    user = db.get_or_404(User, other)
    if friendship(other):
        abort(409, "You're already friends.")
    db.session.add(Friendship(user_id=current_user.id, friend_id=other, role="friend"))
    db.session.commit()
    notify([current_user.id, other], friends=True)
    return {"friendship": user.public_profile()}, 201


@friendship_routes.delete("/<int:id>")
@login_required
def delete_friendship(id):
    if not friendship(id):
        abort(404)
    DirectMessage.query.filter(between(DirectMessage, id, DirectMessage.sender_id)).delete()
    Friendship.query.filter(between(Friendship, id, Friendship.user_id)).delete()
    db.session.commit()
    notify([current_user.id, id], friends=True)
    return {"friendship": id}
