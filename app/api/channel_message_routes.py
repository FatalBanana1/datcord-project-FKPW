from flask import Blueprint, abort, request
from flask_login import login_required
from sqlalchemy.orm import joinedload

from app.models import ChannelMessage, ServerMember, db
from app.aws_s3_upload import upload
from app.socket import notify
from .channel_routes import channel_routes
from .access import data, text, channel_access

channel_message_routes = Blueprint("channel_messages", __name__)


def changed(channel):
    notify([m.user_id for m in channel.server.server_members
            if not channel.is_private or m.role != "pending"], channel=channel.id)


@channel_routes.get("/<int:server_id>/<int:channel_id>/cms")
@login_required
def get_cms(server_id, channel_id):
    channel_access(channel_id, server_id)
    messages = ChannelMessage.query.options(
        joinedload(ChannelMessage.sender).joinedload(ServerMember.user)
    ).filter_by(channel_id=channel_id).order_by(ChannelMessage.id)
    return {"channel_message": [m.to_dict() for m in messages]}


@channel_message_routes.post("/<int:channel_id>")
@channel_message_routes.post("/images/<int:channel_id>")
@login_required
def create_message(channel_id):
    channel, member = channel_access(channel_id)
    content = upload() if request.files else text(data(), "message", 256)
    message = ChannelMessage(sender_id=member.id, message=content, channel_id=channel_id)
    db.session.add(message)
    db.session.commit()
    changed(channel)
    return message.to_dict(), 201


@channel_message_routes.route("/<int:id>", methods=["PUT", "DELETE"])
@login_required
def change_message(id):
    message = db.get_or_404(ChannelMessage, id)
    channel, member = channel_access(message.channel_id)
    if message.sender_id != member.id:
        if request.method != "DELETE" or member.role not in ("admin", "owner"):
            abort(403)
    if request.method == "PUT":
        message.message = text(data(), "message", 256)
    else:
        db.session.delete(message)
    db.session.commit()
    changed(channel)
    return {"id": id} if request.method == "DELETE" else message.to_dict()
