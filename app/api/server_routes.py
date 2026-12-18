from flask import Blueprint, abort, request
from flask_login import login_required, current_user
from sqlalchemy.orm import selectinload

from app.models import db, Server, ServerMember, Channel
from app.aws_s3_upload import profile_image
from app.socket import notify, notify_server
from .access import data, text

server_routes = Blueprint("servers", __name__)


def details(server, member):
    result = {**server.to_dict(), "member_count": len(server.server_members)}
    if member:
        result["membership"] = member.to_dict()
        result["channels"] = [c.to_dict() for c in server.channels
                              if not c.is_private or member.role != "pending"]
    return result


@server_routes.get("/")
@server_routes.get("/user")
@login_required
def servers():
    mine = {m.server_id: m for m in current_user.server_memberships}
    query = Server.query.options(selectinload(Server.server_members), selectinload(Server.channels))
    if request.path.endswith("/user"):
        query = query.filter(Server.id.in_(mine))
    return {"servers": [details(s, mine.get(s.id)) for s in query.order_by(Server.id)]}


def server_fields(server):
    body = data()
    server.name = text(body, "name", 80)
    server.description = text(body, "description", 300)
    server.icon_url = profile_image(body, "icon_url", server.icon_url or "")


@server_routes.post("/")
@login_required
def create_server():
    server = Server(owner_id=current_user.id)
    server_fields(server)
    server.channels.append(Channel(name="general", category="Main", is_private=False))
    owner = ServerMember(user_id=current_user.id, nickname=current_user.username, role="owner")
    server.server_members.append(owner)
    db.session.add(server)
    db.session.commit()
    return {"server": details(server, owner)}, 201


@server_routes.put("/<int:id>")
@login_required
def update_server(id):
    server = db.get_or_404(Server, id)
    if current_user.id != server.owner_id:
        abort(403)
    server_fields(server)
    db.session.commit()
    notify_server(server)
    return {"server": server.to_dict()}


@server_routes.delete("/<int:id>")
@login_required
def delete_server(id):
    server = db.get_or_404(Server, id)
    if current_user.id != server.owner_id:
        abort(403)
    users = [m.user_id for m in server.server_members]
    db.session.delete(server)
    db.session.commit()
    notify(users, server=id)
    return {"server": id}
