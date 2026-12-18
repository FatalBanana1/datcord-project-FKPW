import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useMatch, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { io } from "socket.io-client";
import { refreshDirectory } from "../store";
import { useRequest, useResource } from "../store/api";
import { Action, Avatar, ErrorText, Icon, Search } from "./UI";
import { Explore, Friends, Roster } from "./Directory";
import Chat from "./Chat";
import Editors from "./Editors";
import cow from "../assets/datcord_logo_svg.svg";
import "./workspace.css";

export const serverPath = server => `/channels/${server.id}/${server.channels?.[0]?.id || "new"}`;
export const canManage = member => ["owner", "admin"].includes(member?.role);

function Rail({ servers, server, open, explore }) {
  return <nav className="rail" aria-label="Servers">
    <Link to="/channels/@me" title="Friends" className={`home ${!server && !explore ? "selected" : ""}`}>
      <img src={cow} alt="Friends" />
    </Link>
    <hr />
    {servers?.filter(s => s.membership).map(s =>
      <Link key={s.id} to={serverPath(s)} title={s.name} aria-label={s.name} className={s === server ? "selected" : ""}>
        <Avatar person={s} size={46} />
      </Link>)}
    <hr />
    <Action label="Create server" icon="plus" onClick={() => open("server")} />
    <Link title="Explore servers" aria-label="Explore servers" className={explore ? "selected" : ""} to="/gotMilk">
      <Icon name="compass" />
    </Link>
  </nav>;
}

function Channels({ server, channel, open }) {
  const groups = Object.groupBy(server.channels, c => c.category);
  const manager = canManage(server.membership);
  return <>
    <button className="bar server-title" onClick={() => open("server", server)}>
      <strong>{server.name}</strong><Icon name="chevron-down" />
    </button>
    <div className="nav-scroll">
      {Object.entries(groups).map(([name, items]) =>
        <details open key={name}>
          <summary>{name}</summary>
          {items.map(item =>
            <div key={item.id} className={`nav-item ${item === channel ? "selected" : ""}`}>
              <Link to={`/channels/${server.id}/${item.id}`}>
                <Icon name={item.is_private ? "lock" : "hashtag"} /><span>{item.name}</span>
              </Link>
              {manager && <Action label={`Edit ${item.name}`} icon="gear" onClick={() => open("channel", item)} />}
            </div>)}
        </details>)}
      {manager && <button className="nav-link" onClick={() => open("channel")}><Icon name="plus" />Create channel</button>}
    </div>
    <button className="nav-link self" onClick={() => open("member", server.membership)}>
      <Icon name="pen" />Edit nickname
    </button>
  </>;
}

function Conversations({ user, friend, friends, open, explore }) {
  const [filter, setFilter] = useState("");
  return <>
    <div className="bar"><Search label="Find a friend" value={filter} onChange={setFilter} /></div>
    <div className="nav-scroll">
      <Link className={`nav-link ${!friend && !explore ? "selected" : ""}`} to="/channels/@me">
        <Icon name="user-group" />Friends
      </Link>
      <Link className={`nav-link ${explore ? "selected" : ""}`} to="/gotMilk"><Icon name="compass" />Explore servers</Link>
      <div className="section-label">Direct messages<Action icon="plus" label="Add a friend" onClick={() => open("friends")} /></div>
      {friends?.filter(f => f.username.toLowerCase().includes(filter.toLowerCase())).map(f =>
        <Link key={f.id} className={`nav-link ${f === friend ? "selected" : ""}`} to={`/users/${user.id}/${f.id}`}>
          <Avatar person={f} size={32} /><span>{f.username}</span>
        </Link>)}
    </div>
  </>;
}

function useLive(user, refresh) {
  const [connected, setConnected] = useState(false);
  const [changes, setChanges] = useState({});
  useEffect(() => {
    const socket = io();
    const update = change => {
      if (change.server || change.friends || change.all) refresh();
      setChanges(prev => {
        const next = { ...prev };
        for (const [key, id] of Object.entries(change)) {
          const topic = key === "all" ? key : key + id;
          next[topic] = (prev[topic] || 0) + 1;
        }
        return next;
      });
    };
    let reconnecting = false;
    socket.on("connect", () => {
      setConnected(true);
      if (reconnecting) update({ all: true });
      reconnecting = true;
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("changed", update);
    return () => socket.disconnect();
  }, [user.id, refresh]);
  return { connected, revision: key => (changes[key] || 0) + (changes.all || 0) };
}

export default function Workspace() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = useSelector(s => s.user);
  const servers = useSelector(s => s.servers);
  const friends = useSelector(s => s.friends);
  const params = useMatch("/channels/:serverId/:channelId/:action?")?.params;
  const dm = useMatch("/users/:senderId/:friendId")?.params;
  const explore = Boolean(useMatch("/gotMilk"));
  const [drawer, setDrawer] = useState(false);
  const [roster, setRoster] = useState(() => window.innerWidth > 1060);
  const [modal, setModal] = useState(null);
  const { run, error } = useRequest();
  const refresh = useCallback(() => run(() => dispatch(refreshDirectory())), [dispatch, run]);
  useEffect(() => { refresh(); }, [refresh]);
  const { connected, revision } = useLive(user, refresh);
  const server = servers?.find(s => s.membership && s.id === Number(params?.serverId));
  const channel = server?.channels.find(c => c.id === Number(params.channelId));
  const friend = friends?.find(f => f.id === Number(dm?.friendId));
  const members = useResource(server && `/servers/${server.id}/members`, revision("server" + server?.id));
  const open = (type, target) => setModal({ type, target });
  useEffect(() => {
    setDrawer(false);
    if (window.innerWidth <= 1060) setRoster(false);
    setModal(null);
  }, [pathname]);

  useEffect(() => {
    function escape(e) {
      if (e.key === "Escape" && !modal) {
        setDrawer(false);
        if (window.innerWidth <= 1060) setRoster(false);
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [modal]);

  if (!servers || !friends) return <div className="center" role="status">
    {error ? <><ErrorText>{error}</ErrorText><button onClick={refresh}>Retry</button></> : "Loading your servers…"}
  </div>;
  if (params && !server) return <Navigate replace to="/gotMilk" />;
  if (server && !channel && server.channels.length) return <Navigate replace to={serverPath(server)} />;
  if (dm && (!friend || Number(dm.senderId) !== user.id)) return <Navigate replace to="/channels/@me" />;
  const editing = params?.action === "edit" && canManage(server?.membership);
  const active = editing ? { type: "channel", target: channel } : modal;

  return <div className="workspace" data-theme={user.theme}>
    {drawer && <button className="scrim left-scrim" aria-label="Close menu" onClick={() => setDrawer(false)} />}
    <aside className={`navigation ${drawer ? "shown" : ""}`} onClick={e => { if (e.target.closest("a")) setDrawer(false); }}>
      <Rail {...{ servers, server, open, explore }} />
      <div className="sidebar">
        {server ? <Channels {...{ server, channel, open }} /> : <Conversations {...{ user, friend, friends, open, explore }} />}
        <div className="account">
          <Avatar person={user} /><div><strong>{user.username}</strong>
            <small className={connected ? "online" : ""}>{connected ? "Connected" : "Reconnecting…"}</small>
          </div>
          <Action icon="gear" label="User settings" onClick={() => open("settings")} />
        </div>
      </div>
    </aside>
    <main className="content">
      <header className="bar">
        <Action className="hamburger" icon="bars" label="Open menu" onClick={() => setDrawer(true)} />
        {friend ? <Avatar person={friend} size={30} /> : <Icon name={server ? channel?.is_private ? "lock" : "hashtag" : explore ? "compass" : "user-group"} />}
        <h1>{channel?.name || server?.name || friend?.username || (explore ? "Explore servers" : "Friends")}</h1>
        {server && <Action label="Toggle members" icon="users" aria-pressed={roster} onClick={() => setRoster(!roster)} />}
        {friend && <Action label="Friend settings" icon="ellipsis" onClick={() => open("person", friend)} />}
        {!server && !friend && !explore && <button className="primary compact" onClick={() => open("friends")}>Add friend</button>}
        <button className="mootro" onClick={() => open("settings")}><img src={cow} alt="" />Mootro</button>
      </header>
      <ErrorText>{error}</ErrorText>
      {channel || friend ? <div className="room">
        <Chat key={pathname} {...{ user, channel, friend, server }}
          revision={friend ? revision("direct" + friend.id) : revision("channel" + channel.id) + revision("server" + server.id)} />
        {server && roster && <>
          <button className="scrim right-scrim" aria-label="Close roster" onClick={() => setRoster(false)} />
          <Roster {...{ members, open, server }} close={() => setRoster(false)} />
        </>}
      </div> : server ? <div className="center"><h2>No channels available</h2>
        {canManage(server.membership) && <button className="primary" onClick={() => open("channel")}>Create channel</button>}
      </div> : explore ? <Explore {...{ servers, refresh, open }} /> : <Friends {...{ friends, user, open }} />}
    </main>
    {active && <Editors {...{ user, server, friends, refresh, open }} {...active} close={() => {
      setModal(null);
      if (editing) navigate(`/channels/${server.id}/${channel.id}`, { replace: true });
    }} />}
  </div>;
}
