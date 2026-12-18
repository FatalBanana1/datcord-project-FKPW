# Datcord frontend

The React 19 client uses Vite, React Router, Redux, and Socket.IO. The [main setup](../README.md#run-datcord-locally) installs dependencies and starts the API and built frontend together.

## Live reloading

Keep the Python server running on port 5027. From a second terminal in the repository root, run `npm --prefix react-app run dev`. Visit [the Vite development server](http://127.0.0.1:5174/). Vite forwards API requests and Socket.IO connections to the Python server on the same hostname.

## Build

Run `npm --prefix react-app run build` to regenerate `react-app/build/`. Flask serves that directory and handles direct links to channels, conversations, and Explore. Restart the Python server after changing backend code.

## Layout

- `src/main.jsx` handles navigation and session restoration.
- `src/store/` contains the API client and shared session, server, and friend state.
- `src/components/Landing.jsx` contains the original splash artwork, developer credits, and account screens.
- `src/components/Workspace.jsx` manages navigation, the selected conversation, and live updates.
- `src/components/Chat.jsx` handles message history, editing, and uploads.
- `src/components/Directory.jsx` and `Editors.jsx` cover discovery, moderation, and preferences.
