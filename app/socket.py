"""Only send change notifications. Read and write chat content through authenticated HTTP."""

from flask_login import current_user
from flask_socketio import SocketIO, join_room

socketio = SocketIO(async_mode="threading")


@socketio.on("connect")
def connect(auth=None):
    if not current_user.is_authenticated:
        return False
    join_room(f"user:{current_user.id}")


def notify(users, **change):
    for user_id in set(users):
        socketio.emit("changed", change, to=f"user:{user_id}")


def notify_server(server, *extra_users):
    notify([m.user_id for m in server.server_members] + list(extra_users),
           server=server.id)
