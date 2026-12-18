"""Run with python -m unittest discover -s tests from the repository root."""
from io import BytesIO
import os
from pathlib import Path
import tempfile
import unittest

os.environ.update(DATABASE_URL="sqlite://", FLASK_ENV="testing", S3_BUCKET="")

from app import app, db, socketio
from app.models import ChannelMessage, User


class DatcordTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.original_instance = app.instance_path
        app.instance_path = cls.tmp.name
        app.config["TESTING"] = True

    @classmethod
    def tearDownClass(cls):
        app.instance_path = cls.original_instance
        cls.tmp.cleanup()

    def setUp(self):
        with app.app_context():
            self.assertIsNone(db.engine.url.database)
            db.drop_all()
            db.create_all()
        self.owner, self.member, self.other = [self.account(i) for i in range(1, 4)]
        self.server = self.write(self.owner, "/servers/", name="Coffee", description="Meet here").json["server"]
        self.sid = self.server["id"]
        self.cid = self.server["channels"][0]["id"]
        self.mid = self.write(self.member, f"/servers/{self.sid}/members", role="owner").json["server_member"]["id"]

    def write(self, client, path, method="POST", form=None, status=None, **body):
        headers = {"X-CSRFToken": client.get_cookie("datcord_csrf").value}
        opts = {"data": form} if form else {"json": body}
        response = client.open("/api" + path, method=method, headers=headers, **opts)
        if status:
            self.assertEqual(response.status_code, status, response.json)
        else:
            self.assertLess(response.status_code, 300, response.json)
        return response

    def account(self, i):
        client = app.test_client()
        client.get("/api/auth/")
        self.write(client, "/auth/signup", username=f"account{i}", email=f"user{i}@example.com",
                   password="a-passphrase", status=201)
        return client

    def socket(self, client):
        live = socketio.test_client(app, flask_test_client=client)
        self.assertTrue(live.is_connected())
        self.addCleanup(live.disconnect)
        return live

    def test_session_and_profile(self):
        anon = app.test_client()
        self.assertFalse(socketio.test_client(app, flask_test_client=anon).is_connected())
        self.assertEqual(anon.get("/api/servers/").status_code, 401)
        self.assertEqual(self.owner.post("/api/auth/logout").status_code, 400)
        self.assertNotIn("email", self.owner.get("/api/users/2").json)
        self.write(self.owner, "/users/2/mootro", "PUT", mootro="mootro", status=403)
        self.write(self.owner, "/users/1/mootro", "PUT", mootro="mootro")
        self.write(self.owner, "/users/1", "PUT", theme="purple")
        self.assertEqual(self.owner.get("/api/auth/").json["theme"], "purple")
        self.write(self.owner, "/auth/logout")
        self.assertEqual(self.owner.get("/api/friendships/").status_code, 401)
        self.write(self.owner, "/auth/login", form={"email": "User1@example.com", "password": "a-passphrase"})
        self.assertEqual(self.owner.get("/api/auth/").json["username"], "account1")

    def test_channel_roles_and_private_channel(self):
        url = f"/servers/{self.sid}"
        route = f"{url}/membership/{self.mid}"
        self.write(self.member, route, "PUT", serverMember={"role": "owner"}, status=403)
        self.write(self.member, url + "/channels", name="secret", role="admin", status=403)
        channel = self.write(self.owner, url + "/channels", name="secret", is_private=True).json["channel"]
        cid = channel["id"]
        self.assertNotIn("channels", self.other.get("/api/servers/").json["servers"][0])
        self.assertEqual(len(self.member.get("/api" + url + "/channels").json["channels"]), 1)
        self.write(self.member, f"/cms/{cid}", message="hidden", status=403)
        self.write(self.owner, route, "PUT", serverMember={"role": "member", "nickname": "Moxie"})
        self.write(self.member, f"/cms/{cid}", message="visible")
        self.write(self.owner, url + f"/channels/{cid}", "PUT", name="chat")
        self.write(self.owner, url + f"/channels/{cid}", "DELETE")
        self.write(self.member, route, "DELETE")
        self.write(self.owner, url, "PUT", name="New", description="Welcome")
        self.write(self.owner, url, "DELETE")
        self.assertEqual(self.owner.get("/api/servers/").json["servers"], [])

    def test_channel_notifications_and_editing(self):
        member = self.socket(self.member)
        other = self.socket(self.other)
        response = self.write(self.owner, f"/cms/{self.cid}", message="Hello", sender_id=self.mid)
        message = response.json
        self.assertEqual(message["user_id"], 1)
        self.assertEqual(member.get_received()[0]["args"], [{"channel": self.cid}])
        self.assertEqual(other.get_received(), [])
        self.assertEqual(self.other.get(f"/api/channels/{self.sid}/{self.cid}/cms").status_code, 403)
        url = f"/cms/{message['id']}"
        self.write(self.member, url, "PUT", message="Changed", status=403)
        self.write(self.owner, url, "PUT", message="Changed")
        self.write(self.owner, url, "DELETE")
        self.write(self.owner, f"/cms/{self.cid}", message="  ", status=400)

    def test_private_conversation(self):
        self.write(self.owner, "/friendships/", memberId=2)
        self.write(self.member, "/friendships/", memberId=1, status=409)
        recipient, outsider = self.socket(self.member), self.socket(self.other)
        message = self.write(self.owner, "/dms/2", message="Hi", sender_id=3).json
        self.assertEqual(message["sender_id"], 1)
        self.assertEqual(recipient.get_received()[0]["args"], [{"direct": 1}])
        self.assertEqual(outsider.get_received(), [])
        self.assertEqual(self.member.get("/api/dms/1").json["direct_message"], [message])
        self.assertEqual(self.other.get("/api/dms/1").status_code, 403)
        url = f"/dms/{message['id']}"
        self.write(self.member, url, "PUT", message="Edited", status=403)
        self.write(self.other, url, "DELETE", status=403)
        self.write(self.owner, url, "PUT", message="Edited")
        self.write(self.owner, url, "DELETE")
        self.write(self.member, "/friendships/1", "DELETE")

    def test_images(self):
        path = f"/cms/{self.cid}"
        self.write(self.member, path, form={"image": (BytesIO(b"not a png"), "fake.png")}, status=400)
        with Path("react-app/src/assets/favicon.png").open("rb") as image:
            response = self.write(self.member, path, form={"image": (image, "cow.png")})
        self.assertEqual(response.json["sender_id"], self.mid)
        url = response.json["message"]
        with self.owner.get(url) as picture:
            self.assertEqual(picture.status_code, 200)
            self.assertEqual(picture.mimetype, "image/png")
        self.assertEqual(self.other.get(url).status_code, 404)
        self.write(self.other, "/servers/", name="Test", description="Test", icon_url=url, status=400)

    def test_seed_twice(self):
        with app.app_context():
            db.drop_all()
            db.create_all()
        for _ in range(2):
            result = app.test_cli_runner().invoke(args=["seed", "all"])
            self.assertEqual(result.exit_code, 0, result.exception)
        with app.app_context():
            self.assertEqual(User.query.count(), 39)
            self.assertTrue(all(m.sender.server_id == m.channel.server_id for m in ChannelMessage.query))
        for email, password in [("supa", "password4"), ("fahd", "password"), ("choco", "password3")]:
            client = app.test_client()
            client.get("/api/auth/")
            self.write(client, "/auth/login", email=email + "@gmail.com", password=password)
            self.assertEqual(client.get("/api/channels/1/14/cms").status_code, 200)
