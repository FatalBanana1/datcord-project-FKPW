"""Validated image storage. Local development needs no AWS credentials."""
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

from flask import abort, current_app, redirect, request, send_from_directory
from flask_login import current_user
from PIL import Image

from .models import ChannelMessage, DirectMessage, Server, User

MIME = {"JPEG": "image/jpeg", "PNG": "image/png", "GIF": "image/gif", "WEBP": "image/webp"}


def upload():
    image = request.files.get("image")
    if not image:
        abort(400, "Choose an image.")
    try:
        with Image.open(image.stream, formats=list(MIME)) as picture:
            kind = picture.format
            if picture.width * picture.height > 24000000:
                abort(400, "Choose an image smaller than 24 megapixels.")
            picture.verify()
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        abort(400, "Choose a valid PNG, JPEG, GIF or WebP image.")
    image.stream.seek(0)
    name = f"{uuid4().hex}.{kind.lower()}"
    bucket = os.getenv("S3_BUCKET")
    if bucket:
        import boto3
        boto3.client("s3").upload_fileobj(
            image.stream, bucket, name, ExtraArgs={"ContentType": MIME[kind]}
        )
    else:
        folder = Path(current_app.instance_path) / "uploads"
        folder.mkdir(parents=True, exist_ok=True)
        image.save(folder / name)
    return f"/api/images/{name}"


def profile_image(body, key, default=""):
    if request.files.get("image"):
        return upload()
    value = body.get(key, default)
    if value == default or value == "":
        return value
    if not isinstance(value, str) or len(value) > 1500 or not value.startswith("https://"):
        abort(400, "Use an HTTPS image URL.")
    try:
        if not urlsplit(value).hostname:
            abort(400)
    except ValueError:
        abort(400, "Invalid image URL.")
    return value


def serve_image(name):
    if not re.fullmatch(r"[a-f0-9]{32}\.(png|jpeg|gif|webp)", name):
        abort(404)
    url = f"/api/images/{name}"
    visible = User.query.filter_by(display_pic=url).first() or Server.query.filter_by(icon_url=url).first()
    if not visible:
        visible = DirectMessage.query.filter_by(message=url).filter(
            (DirectMessage.sender_id == current_user.id) | (DirectMessage.friend_id == current_user.id)
        ).first()
    if not visible:
        channels = ChannelMessage.query.filter_by(message=url)
        visible = any(m.server_id == msg.channel.server_id and
                      (not msg.channel.is_private or m.role != "pending")
                      for msg in channels for m in current_user.server_memberships)
    if not visible:
        abort(404)
    bucket = os.getenv("S3_BUCKET")
    if bucket:
        import boto3
        return redirect(boto3.client("s3").generate_presigned_url(
            "get_object", Params={"Bucket": bucket, "Key": name}, ExpiresIn=120
        ))
    return send_from_directory(Path(current_app.instance_path) / "uploads", name)
