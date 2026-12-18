from flask import Blueprint, request, abort
from flask_login import current_user, login_required

from app.models import DirectMessage, db
from app.aws_s3_upload import upload
from app.socket import notify
from .access import between, data, require_friend, text

direct_message_routes = Blueprint("direct_messages", __name__)


def changed(other):
    notify([current_user.id], direct=other)
    notify([other], direct=current_user.id)


@direct_message_routes.get("/<int:id>")
@login_required
def get_dms(id):
    require_friend(id)
    messages = DirectMessage.query.filter(
        between(DirectMessage, id, DirectMessage.sender_id)
    ).order_by(DirectMessage.id)
    return {"direct_message": [m.to_dict() for m in messages]}


@direct_message_routes.post("/<int:id>")
@direct_message_routes.post("/images/<int:id>")
@login_required
def create_message(id):
    require_friend(id)
    content = upload() if request.files else text(data(), "message", 256)
    message = DirectMessage(sender_id=current_user.id, friend_id=id, message=content)
    db.session.add(message)
    db.session.commit()
    changed(id)
    return message.to_dict(), 201


@direct_message_routes.route("/<int:id>", methods=["PUT", "DELETE"])
@login_required
def change_message(id):
    message = db.get_or_404(DirectMessage, id)
    if message.sender_id != current_user.id:
        abort(403)
    other = message.friend_id
    require_friend(other)
    if request.method == "PUT":
        message.message = text(data(), "message", 256)
    else:
        db.session.delete(message)
    db.session.commit()
    changed(other)
    return {"id": id} if request.method == "DELETE" else message.to_dict()
