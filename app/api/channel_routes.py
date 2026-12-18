from flask import Blueprint, abort, request
from flask_login import login_required

from app.models import Channel, db
from app.socket import notify_server
from .server_routes import server_routes, details
from .access import membership, channel_access, text, data

channel_routes = Blueprint("channels", __name__)


@server_routes.get("/<int:server_id>/channels")
@login_required
def get_all_channels(server_id):
    member = membership(server_id)
    server = details(member.server, member)
    return {"channels": server["channels"], "server": server}


@server_routes.get("/<int:server_id>/channels/<int:channel_id>/members")
@login_required
def get_channel_members(server_id, channel_id):
    channel, _ = channel_access(channel_id, server_id)
    return {"channel_members": [m.to_dict() for m in channel.server.server_members
                                if not channel.is_private or m.role != "pending"]}


def channel_fields(channel):
    body = data()
    channel.name = text(body, "name", 60)
    channel.category = text(body, "category", 40, "Main") if body.get("category") else "Main"
    private = body.get("is_private", False)
    if not isinstance(private, bool):
        abort(400)
    channel.is_private = private


@server_routes.post("/<int:server_id>/channels")
@login_required
def create_channel(server_id):
    member = membership(server_id, manage=True)
    channel = Channel(server_id=server_id)
    channel_fields(channel)
    db.session.add(channel)
    db.session.commit()
    notify_server(member.server)
    return {"channel": channel.to_dict()}, 201


@server_routes.route("/<int:server_id>/channels/<int:channel_id>", methods=["PUT", "DELETE"])
@login_required
def change_channel(server_id, channel_id):
    member = membership(server_id, manage=True)
    channel = Channel.query.filter_by(id=channel_id, server_id=server_id).first_or_404()
    if request.method == "PUT":
        channel_fields(channel)
    else:
        db.session.delete(channel)
    db.session.commit()
    notify_server(member.server)
    return {"channel": channel.to_dict()}
