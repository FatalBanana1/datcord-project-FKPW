from flask import abort, request
from flask_login import current_user
from sqlalchemy import and_, or_

from app.models import db, Friendship, ServerMember, Channel


def data():
    if request.mimetype == "multipart/form-data":
        return request.form
    body = request.get_json()
    if not isinstance(body, dict):
        abort(400, "Expected an object.")
    return body


def text(body, key, limit, default=None):
    value = body.get(key, default)
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > limit:
        abort(400, f"Enter a {key} between 1 and {limit} characters.")
    if key == "message" and value.strip().startswith("/api/images/"):
        abort(400, "Attach images with the upload button.")
    return value.strip()


def membership(server_id, manage=False):
    member = ServerMember.query.filter_by(server_id=server_id, user_id=current_user.id).first()
    if not member or (manage and member.role not in ("admin", "owner")):
        abort(403)
    return member


def channel_access(channel_id, server_id=None):
    channel = db.get_or_404(Channel, channel_id)
    if server_id is not None and server_id != channel.server_id:
        abort(404)
    member = membership(channel.server_id)
    if channel.is_private and member.role == "pending":
        abort(403)
    return channel, member


def between(model, other, sender):
    return or_(
        and_(sender == current_user.id, model.friend_id == other),
        and_(sender == other, model.friend_id == current_user.id),
    )


def friendship(other):
    return Friendship.query.filter(between(Friendship, other, Friendship.user_id)).first()


def require_friend(other):
    if not friendship(other):
        abort(403, "Add this person as a friend to chat.")
