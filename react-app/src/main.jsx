import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Provider, useSelector, useDispatch } from "react-redux";
import "@fortawesome/fontawesome-free/css/fontawesome.css";
import "@fortawesome/fontawesome-free/css/solid.css";
import "./index.css";
import { store, session } from "./store";
import { api, useRequest } from "./store/api";
import { Landing, Auth } from "./components/Landing";
import Workspace from "./components/Workspace";

function App() {
  const user = useSelector(state => state.user);
  const dispatch = useDispatch();
  const { run, error } = useRequest();
  useEffect(() => {
    run(async () => {
      const data = await api("/auth/");
      dispatch(session(data.id ? data : null));
    });
  }, [dispatch, run]);

  if (error) return <div className="center">Unable to reach Datcord. <button onClick={() => location.reload()}>Retry</button></div>;
  if (user === undefined) return <div className="center" role="status">Loading Datcord…</div>;
  return <Routes>
    <Route path="/" element={<Landing user={user} />} />
    {["/login", "/register"].map(path => <Route key={path} path={path}
      element={user ? <Navigate replace to="/channels/@me" /> : <Auth register={path === "/register"} />} />)}
    <Route path="*" element={user ? <Workspace /> : <Navigate replace to="/login" />} />
  </Routes>;
}

createRoot(document.getElementById("root")).render(
  <Provider store={store}><BrowserRouter><App /></BrowserRouter></Provider>
);
