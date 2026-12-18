# Datcord API

All routes in the tables use the `/api` prefix. The frontend sends requests to the same origin as the Flask server. Responses are JSON unless the route serves an image. The live route list is available at `GET /api/docs`.

## Sessions

Request `GET /api/auth/` before writing. Keep the session cookie and send the `datcord_csrf` cookie value as the `X-CSRFToken` header with each POST, PUT, and DELETE. Requests accept JSON, or multipart form data for image uploads. Validation failures return an `errors` list or a mapping of fields to lists. A missing login returns 401 on protected routes, insufficient permissions return 403, and unavailable records return 404.

| Method | Path | Input or result |
| --- | --- | --- |
| GET | `/auth/` | Current user or an unauthorized result |
| POST | `/auth/signup` | Username, email, and password of 8–256 characters. Optional `image` file or `display_pic` HTTPS URL |
| POST | `/auth/login` | `email` and `password` |
| POST | `/auth/logout` | End the current session |
| PUT | `/auth/update_image` | `image` file or `display_pic` HTTPS URL |
| GET | `/users/` or `/users/<id>` | Public profiles |
| PUT | `/users/<id>` | Your own `theme`, one of `dark`, `light`, or `purple` |
| PUT | `/users/<id>/mootro` | Your own `mootro` value, either `mootro` or `regular`. Leaving resets the theme |

## Servers and membership

| Method | Path | Input or result |
| --- | --- | --- |
| GET | `/servers/` or `/servers/user` | All discoverable servers or just yours. Joined servers include membership and accessible channels |
| POST | `/servers/` | `name` and `description`, optional `image` file or `icon_url` HTTPS URL. Adds the owner and a general channel |
| PUT, DELETE | `/servers/<id>` | Owner only. Update the same fields or delete the server |
| GET, POST | `/servers/<id>/members` | List members or join as pending |
| PUT, DELETE | `/servers/<id>/membership/<member>` | Update `serverMember` with `nickname` and/or `role`, leave, or remove a member. Removal deletes their channel messages |
| GET, POST | `/servers/<id>/channels` | List or create a channel with `name`, optional `category` and boolean `is_private` |
| PUT, DELETE | `/servers/<id>/channels/<channel>` | Update channel fields or remove the channel and its messages |
| GET | `/servers/<id>/channels/<channel>/members` | Members who can view this channel |

Pending members can access public channels. Members, admins and owners can access private channels. Admins and owners manage channels and approve pending members. Only an owner can grant admin access. Members can edit their own nicknames.

## Friends and messages

| Method | Path | Input or result |
| --- | --- | --- |
| GET, POST | `/friendships/` | List friends or add a friend with integer `memberId` |
| DELETE | `/friendships/<user>` | Remove the friendship and its conversation |
| GET | `/channels/<server>/<channel>/cms` | Channel history in `channel_message` |
| POST | `/cms/<channel>` | New message in an accessible channel |
| GET, POST | `/dms/<friend>` | Read `direct_message` history or message a friend |
| PUT, DELETE | `/cms/<message>` or `/dms/<message>` | Edit or remove your own message. Admins and owners can also delete channel messages |
| GET | `/images/<name>` | Retrieve an authorized attachment or profile image |

Send a `message` string of up to 256 characters or an `image` file in a multipart POST. PNG, JPEG, GIF, and WebP are supported within the 8 MiB request limit. The server determines the sender from the session.

Socket.IO joins authenticated connections to a per-user room. The `changed` event identifies a channel, conversation, server, or friendship list that needs refreshing. Clients request the current contents over HTTP after receiving an update.

## Database schema

![Datcord database diagram](./datcords-schema.png)
