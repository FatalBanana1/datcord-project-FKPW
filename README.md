# Datcord - by Fahd, Keenly, Peter, and Wasiq

## 🐄 **About**

Datcord is a group chat app inspired by Discord. Create a server, organize conversations by channel, and send direct messages to friends. Chat updates arrive through Socket.IO. The interface includes member roles, image sharing, and three themes.

[Run Datcord locally](#run-datcord-locally) | [API guide](./ApiDocs.md)

## 💻 **Tech Stack**

### Languages

[![JavaScript][javascript-shield]][javascript-url]
[![Python][python-shield]][python-url]
[![HTML][html-shield]][html-url]
[![CSS][css-shield]][css-url]

### Backend Development

[![Flask][flask-shield]][flask-url]

### Frontend Development

[![react][react-shield]][react-url]
[![react-router][react-router-shield]][react-router-url]
[![redux][redux-shield]][redux-url]

## ✨ **Features**

The original project demos below show the earlier design.

### Splash Page

![Datcord splash page](https://i.imgur.com/BtrFnzG.gif)

### Servers

![Creating and managing servers](https://i.imgur.com/nf1bRTx.gif)

### Channels

![Channel settings](https://i.imgur.com/hCViw3z.gif)

### Channel Messages

![Chatting in a channel](https://i.imgur.com/b4omBbw.gif)

### Memberships

Join a server from Explore. Pending members can participate in public channels. Owners and admins can approve members, edit channels, and moderate chat. Select a member to manage their role or change your own nickname.

### Themes

Open user settings to try the free Mootro demo and switch between Dark, Light, and Purplicious.

### Friends and direct messages

Search for users from Friends or open a member profile. Adding a friend starts a direct conversation. Removing a friend deletes the conversation for both people.

## Run Datcord locally

Use Python 3.11 or newer and Node.js 22.12 or newer with npm. The local defaults use SQLite and store uploads in the ignored `instance/` folder. No cloud account or environment file is required.

### Windows PowerShell

From the repository root, run the following commands.

```powershell
.\install.cmd
.\start.cmd
```

Open [Datcord on port 5027](http://127.0.0.1:5027/). Choose **Try the demo** and select **Dhaf** for the admin view, **supadupa** for a Mootro member, or **choco** for a pending member. To try real-time messaging, open a private window and select a second account.

Use **Ctrl+C** to stop the server. Run the start command again to rebuild the frontend, apply migrations, and reopen the same database. The launcher only seeds an empty local installation. Use the install command again when dependencies change.

### macOS and Linux

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm --prefix react-app ci --include=dev
npm --prefix react-app run build
python -m app.local
python -m app
```

### Development and verification

See the [frontend guide](./react-app/README.md) for live reloading. To run the backend tests, activate the virtual environment and use the following command. The suite uses a separate in-memory database.

```sh
python -m unittest discover -s tests -v
```

The launcher binds to the local machine. Keep the shared demo accounts and development server off public networks. Production requires a separate secret key, PostgreSQL database and schema, and persistent image storage. See [.env.example](./.env.example).

<!-- MARKDOWN LINKS & IMAGES -->

[javascript-shield]: https://img.shields.io/badge/JavaScript-323330?style=for-the-badge&logo=javascript&logoColor=F7DF1E
[python-shield]: https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white
[html-shield]: https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white
[css-shield]: https://img.shields.io/badge/CSS-239120?&style=for-the-badge&logo=css3&logoColor=white
[flask-shield]: https://img.shields.io/badge/Flask-000000?style=for-the-badge&logo=flask&logoColor=white
[sqlite-shield]: https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white
[postgresql-shield]: https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white
[react-shield]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[react-router-shield]: https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=react-router&logoColor=white
[redux-shield]: https://img.shields.io/badge/Redux-593D88?style=for-the-badge&logo=redux&logoColor=white
[linkedin-shield]: https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white
[javascript-url]: https://www.javascript.com/
[python-url]: https://www.python.org/
[html-url]: https://www.w3.org/html/
[css-url]: https://www.w3.org/Style/CSS/Overview.en.html
[flask-url]: https://flask.palletsprojects.com/
[sqlite-url]: https://www.sqlite.org/index.html
[postgresql-url]: https://www.postgresql.org/
[react-url]: https://react.dev/
[react-router-url]: https://reactrouter.com/
[redux-url]: https://redux.js.org/
[linkedin-url]: https://www.linkedin.com/in/nguyenpeterviet/


## Database Schema Design

![datcord-dbdiagram]

[datcord-dbdiagram]: ./datcord-schema.png
