from flask import Blueprint, abort, request
from flask_login import login_required, current_user
from sqlalchemy.orm import joinedload

from app.models import db, Server, ServerMember
from app.socket import notify_server
from .access import membership, data, text

server_member_routes = Blueprint("server_members", __name__)


@server_member_routes.get("/<int:server_id>/members")
@login_required
def all_server_members(server_id):
    membership(server_id)
    query = ServerMember.query.options(joinedload(ServerMember.user)).filter_by(server_id=server_id)
    return {"server_members": [m.to_dict() for m in query.order_by(ServerMember.nickname)]}


@server_member_routes.post("/<int:server_id>/members")
@login_required
def add_server_member(server_id):
    server = db.get_or_404(Server, server_id)
    if ServerMember.query.filter_by(server_id=server_id, user_id=current_user.id).first():
        abort(409, "You've already joined this server.")
    member = ServerMember(user_id=current_user.id, server_id=server_id,
                          nickname=current_user.username, role="pending")
    db.session.add(member)
    db.session.commit()
    notify_server(server)
    return {"server_member": member.to_dict()}, 201


@server_member_routes.route("/<int:server_id>/membership/<int:member_id>", methods=["PUT", "DELETE"])
@login_required
def change_server_member(server_id, member_id):
    actor = membership(server_id)
    target = ServerMember.query.filter_by(id=member_id, server_id=server_id).first_or_404()
    own = actor.id == target.id
    can_manage = actor.role == "owner" or (
        actor.role == "admin" and target.role in ("member", "pending")
    )
    if not own and not can_manage:
        abort(403)
    server = actor.server
    user_id = target.user_id
    if request.method == "DELETE":
        if server.owner_id == user_id:
            abort(403, "The owner cannot leave their own server.")
        db.session.delete(target)
        result = member_id
    else:
        body = data().get("serverMember")
        if not isinstance(body, dict):
            abort(400)
        role = body.get("role", target.role)
        if role != target.role:
            if own or not can_manage or target.role == "owner":
                abort(403)
            if role not in ("admin", "member", "pending") or (role == "admin" and actor.role != "owner"):
                abort(403)
            target.role = role
        target.nickname = text(body, "nickname", 64, target.nickname)
        result = target.to_dict()
    db.session.commit()
    notify_server(server, user_id)
    return {"server_member": result}
