from pathlib import Path

from flask import Flask, request, redirect, send_from_directory
from flask_login import LoginManager, login_required
from flask_migrate import Migrate
from flask_wtf.csrf import CSRFProtect, generate_csrf
from werkzeug.exceptions import HTTPException

from .config import Config, production
from .models import db, User
from .aws_s3_upload import serve_image
from .api import (
    user_routes, auth_routes, server_routes, channel_routes,
    channel_message_routes, friendship_routes, direct_message_routes,
    server_member_routes,
)
from .seeds import seed_commands
from .socket import socketio

app = Flask(__name__, static_folder=None)
app.config.from_object(Config)
web = Path(app.root_path).parent / "react-app" / "build"
login = LoginManager(app)
db.init_app(app)
Migrate(app, db)
socketio.init_app(app)
app.cli.add_command(seed_commands)


@login.user_loader
def load_user(user_id):
    return db.session.get(User, int(user_id))


@login.unauthorized_handler
def unauthorized():
    return {"errors": ["Please log in again."]}, 401


@app.before_request
def https_redirect():
    if production and request.headers.get("X-Forwarded-Proto") == "http":
        return redirect(request.url.replace("http://", "https://", 1), code=308)


CSRFProtect(app)


@app.after_request
def api_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
        response.set_cookie("datcord_csrf", generate_csrf(), secure=production, samesite="Lax")
    return response


@app.errorhandler(HTTPException)
def api_error(exc):
    if request.path.startswith("/api/"):
        return {"errors": [exc.description]}, exc.code
    return exc


app.add_url_rule("/api/images/<name>", view_func=login_required(serve_image))
app.register_blueprint(user_routes, url_prefix="/api/users")
app.register_blueprint(auth_routes, url_prefix="/api/auth")
app.register_blueprint(server_routes, url_prefix="/api/servers")
app.register_blueprint(server_member_routes, url_prefix="/api/servers")
app.register_blueprint(channel_routes, url_prefix="/api/channels")
app.register_blueprint(channel_message_routes, url_prefix="/api/cms")
app.register_blueprint(friendship_routes, url_prefix="/api/friendships")
app.register_blueprint(direct_message_routes, url_prefix="/api/dms")


@app.get("/api/docs")
def api_help():
    routes = {}
    for rule in app.url_map.iter_rules():
        if rule.rule.startswith("/api/"):
            routes.setdefault(rule.rule, []).extend(sorted(rule.methods - {"OPTIONS", "HEAD"}))
    return routes


@app.get("/")
@app.get("/<path:path>")
def react_root(path=""):
    if path == "api" or path.startswith("api/"):
        return {"errors": ["Unknown API route."]}, 404
    if path.startswith("assets/") or "." in path.rsplit("/", 1)[-1]:
        return send_from_directory(web, path)
    return send_from_directory(web, "index.html")
