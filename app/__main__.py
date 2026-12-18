from . import app, socketio

if __name__ == "__main__":
    print("Datcord is running at http://127.0.0.1:5027/", flush=True)
    socketio.run(app, host="127.0.0.1", port=5027, debug=False,
                 use_reloader=False, allow_unsafe_werkzeug=True)
