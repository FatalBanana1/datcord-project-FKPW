import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Action, Avatar, ErrorText, Icon, Search } from "./UI";
import { api, useRequest } from "../store/api";
import { serverPath } from "./Workspace";

export function Friends({ friends, user, open }) {
  const [query, setQuery] = useState("");
  const visible = friends.filter(f => f.username.toLowerCase().includes(query.toLowerCase()));
  return <section className="directory friends">
    <Search value={query} onChange={setQuery} label="Search friends" />
    <h2 className="section-label">All friends · {visible.length}</h2>
    {visible.map(f => <div key={f.id} className="friend-row">
      <Link to={`/users/${user.id}/${f.id}`}>
        <Avatar person={f} size={40} /><strong>{f.username}</strong><Icon name="message" />
      </Link>
      <Action label={`Options for ${f.username}`} icon="ellipsis" onClick={() => open("person", f)} />
    </div>)}
    {!visible.length && <p>{friends.length ? "No matching friends." : "Add a friend to start a conversation."}</p>}
  </section>;
}

export function Explore({ servers, refresh, open }) {
  const [query, setQuery] = useState("");
  const { run, error, busy } = useRequest();
  const navigate = useNavigate();
  const visible = servers.filter(s => (s.name + " " + s.description).toLowerCase().includes(query.toLowerCase()));
  function join(server) {
    run(async () => {
      if (!server.membership) {
        await api(`/servers/${server.id}/members`, "POST");
        await refresh();
      }
      navigate(serverPath(server));
    });
  }
  return <section className="directory explore">
    <div className="banner">
      <h2>Find your herd</h2>
      <Search value={query} onChange={setQuery} label="Search servers" />
    </div>
    <div className="section-label">Communities · {visible.length}
      <button className="link" onClick={() => open("server")}>Create server</button>
    </div>
    <ErrorText>{error}</ErrorText>
    <div className="server-grid">
      {visible.map(s => <article key={s.id}>
        <Avatar person={s} size={56} />
        <h3>{s.name}</h3><p>{s.description}</p>
        <footer><small>{s.member_count} {s.member_count === 1 ? "member" : "members"}</small>
          <button className={s.membership ? "subtle compact" : "primary compact"} disabled={busy} onClick={() => join(s)}>
            {s.membership ? "Open" : "Join server"}
          </button>
        </footer>
      </article>)}
    </div>
    {!visible.length && <p>No servers match your search.</p>}
  </section>;
}

export function Roster({ members, open, server, close }) {
  const [query, setQuery] = useState("");
  const people = members.data?.server_members?.filter(m =>
    (m.nickname + " " + m.username).toLowerCase().includes(query.toLowerCase()));
  return <aside className="roster">
    <header><Search value={query} onChange={setQuery} label="Find a member" />
      <Action icon="xmark" label="Close members" onClick={close} /></header>
    <ErrorText>{members.error}</ErrorText>
    {people?.length === 0 && <p>No members found.</p>}
    {["owner", "admin", "member", "pending"].map(role => {
      const group = people?.filter(m => m.role === role);
      if (!group?.length) return null;
      return <section key={role}>
        <h2 className="section-label">{role}{role !== "pending" && group.length > 1 ? "s" : ""} · {group.length}</h2>
        {group.map(m => <button key={m.id} className={`nav-link ${m.role}`} onClick={() => open("member", m)}>
          <Avatar person={m} size={32} /><span>{m.nickname}</span>
          {m.id === server.membership.id && <small>You</small>}
          {role === "owner" && <Icon name="crown" />}
        </button>)}
      </section>;
    })}
  </aside>;
}
