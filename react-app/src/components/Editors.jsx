import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { session } from "../store";
import { api, useRequest, useResource } from "../store/api";
import { Avatar, Confirm, Dialog, ErrorText, Field, Icon, Search } from "./UI";
import { serverPath } from "./Workspace";

function Form({ title, close, save, children, remove, action, submit = "Save changes" }) {
  const { run, busy, error } = useRequest();
  const [confirm, setConfirm] = useState(false);
  if (confirm) return <Confirm {...remove} close={() => setConfirm(false)} onConfirm={async () => {
    await remove.onConfirm();
    close();
  }} />;
  function onSubmit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(async () => { await save(form); close(); });
  }
  return <Dialog title={title} close={close}>
    <form className="editor" onSubmit={onSubmit}>
      {children}
      <ErrorText>{error}</ErrorText>
      <footer>
        {remove && <button type="button" className="delete" disabled={busy} onClick={() => setConfirm(true)}>{remove.action}</button>}
        {action}
        {save && <button className="primary" disabled={busy}>{submit}</button>}
      </footer>
    </form>
  </Dialog>;
}

function ServerEditor({ target, user, close, refresh, open }) {
  const navigate = useNavigate();
  const owner = !target || target.owner_id === user.id;
  const path = "/servers/" + (target?.id || "");
  async function save(body) {
    if (target?.icon_url?.startsWith("/api/images/") && !body.get("icon_url")) body.delete("icon_url");
    const { server } = await api(path, target ? "PUT" : "POST", body);
    await refresh();
    if (!target) navigate(serverPath(server));
  }
  const remove = target && {
    title: owner ? "Delete server?" : "Leave server?",
    description: owner ? "All channels and messages in this server will be permanently deleted."
      : "Leaving also removes your messages from this server.",
    action: owner ? "Delete server" : "Leave server",
    onConfirm: async () => {
      await api(owner ? path : `${path}/membership/${target.membership.id}`, "DELETE");
      navigate("/gotMilk");
      await refresh();
    },
  };
  if (!owner) return <Form title={target.name} {...{ close, remove }}
    action={<button className="subtle" type="button" onClick={() => open("member", target.membership)}>Edit nickname</button>}>
    <p>{target.description}</p><p>Your role · {target.membership.role}</p>
  </Form>;
  return <Form title={target ? "Server settings" : "Create server"} {...{ close, save, remove }}
    submit={target ? "Save changes" : "Create server"}>
    <Field label="Server name" name="name" defaultValue={target?.name} maxLength={80} required />
    <Field label="Description" name="description" multiline rows={3} defaultValue={target?.description} maxLength={300} required />
    <Field label="Server icon" name="image" type="file" accept="image/jpeg,image/png,image/gif,image/webp" />
    <Field label="Or use an image URL" name="icon_url" type="url" placeholder="https://"
      defaultValue={target?.icon_url?.startsWith("https://") ? target.icon_url : ""}
    />
  </Form>;
}

function ChannelEditor({ target, server, close, refresh }) {
  const navigate = useNavigate();
  const path = `/servers/${server.id}/channels` + (target ? "/" + target.id : "");
  async function save(form) {
    const { channel } = await api(path, target ? "PUT" : "POST", {
      name: form.get("name"), category: form.get("category"), is_private: form.has("private"),
    });
    await refresh();
    if (!target) navigate(`/channels/${server.id}/${channel.id}`);
  }
  const remove = target && {
    title: "Delete channel?", action: "Delete channel",
    description: `All messages in #${target.name} will also be deleted.`,
    onConfirm: async () => { await api(path, "DELETE"); await refresh(); },
  };
  return <Form title={target ? "Edit channel" : "Create channel"} {...{ close, save, remove }}
    submit={target ? "Save changes" : "Create channel"}>
    <Field label="Channel name" name="name" maxLength={60} required defaultValue={target?.name} />
    <Field label="Category" name="category" placeholder="Main" maxLength={40} defaultValue={target?.category} list="categories" />
    <datalist id="categories">{[...new Set(server.channels.map(c => c.category))].map(c => <option key={c}>{c}</option>)}</datalist>
    <label className="check"><input type="checkbox" name="private" defaultChecked={target?.is_private} /> Private channel</label>
    <small>Private channels are hidden from pending members.</small>
  </Form>;
}

function MemberEditor({ target, server, friends, user, refresh, close }) {
  const navigate = useNavigate();
  const self = target.user_id === user.id;
  const owner = server.membership.role === "owner";
  const manage = !self && (owner || (server.membership.role === "admin" && ["member", "pending"].includes(target.role)));
  const path = `/servers/${server.id}/membership/${target.id}`;
  const { run, busy, error } = useRequest();
  async function save(form) {
    await api(path, "PUT", { serverMember: Object.fromEntries(form) });
    await refresh();
  }
  const remove = manage && {
    title: "Remove member?", description: "Their membership and messages in this server will be deleted.",
    action: "Remove", onConfirm: async () => { await api(path, "DELETE"); await refresh(); },
  };
  const friend = friends.some(f => f.id === target.user_id);
  function connect() {
    run(async () => {
      if (!friend) {
        await api("/friendships/", "POST", { memberId: target.user_id });
        await refresh();
      }
      navigate(`/users/${user.id}/${target.user_id}`);
    });
  }
  return <Form title={self ? "Edit nickname" : "Member details"} close={close} remove={remove} save={self || manage ? save : null}>
    <div className="identity"><Avatar person={target} size={48} /><div><strong>{target.username}</strong><p>{target.role}</p></div></div>
    {!self && <button className="subtle" type="button" disabled={busy} onClick={connect}>
      {friend ? "Message" : "Add friend"}
    </button>}
    <ErrorText>{error}</ErrorText>
    {self || manage ? <Field label="Nickname" name="nickname" maxLength={64} required defaultValue={target.nickname} />
      : <p>Known here as {target.nickname}</p>}
    {manage && <label className="field">Role<select name="role" defaultValue={target.role}>
      <option value="member">Member</option><option value="pending">Pending</option>
      {owner && <option value="admin">Admin</option>}
    </select></label>}
  </Form>;
}

function AddFriend({ user, friends, refresh, close }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const people = useResource("/users/");
  const { run, error, busy } = useRequest();
  const matches = people.data?.users.filter(u => u.id !== user.id && !friends.some(f => f.id === u.id) &&
    u.username.toLowerCase().includes(query.toLowerCase()));
  function add(id) {
    run(async () => {
      await api("/friendships/", "POST", { memberId: id });
      await refresh();
      navigate(`/users/${user.id}/${id}`);
    });
  }
  return <Dialog title="Add a friend" close={close}>
    <Search value={query} onChange={setQuery} label="Search by username" />
    <ErrorText>{error || people.error}</ErrorText>
    <div className="people">
      {matches?.map(person => <button className="nav-link" key={person.id} onClick={() => add(person.id)} disabled={busy}>
        <Avatar person={person} /><span>{person.username}</span><Icon name="user-plus" />
      </button>)}
      {!matches?.length && people.data && <p>No new people found.</p>}
    </div>
  </Dialog>;
}

function Friend({ target, refresh, close, user }) {
  const navigate = useNavigate();
  const remove = {
    title: "Remove friend?", action: "Remove friend",
    description: `Removing ${target.username} also deletes your shared message history for both of you.`,
    onConfirm: async () => {
      await api("/friendships/" + target.id, "DELETE");
      navigate("/channels/@me");
      await refresh();
    },
  };
  return <Form title={target.username} close={close} remove={remove}
    action={<button type="button" className="primary" onClick={() => {
      navigate(`/users/${user.id}/${target.id}`);
      close();
    }}>Message</button>}>
    <div className="identity"><Avatar person={target} size={52} />Friends on Datcord</div>
  </Form>;
}

function Settings({ user, close }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { run, busy, error } = useRequest();
  const unlocked = user.mootro === "mootro";
  function update(path, body) {
    run(async () => {
      const updated = await api(path, "PUT", body);
      dispatch({ type: "profile", user: updated });
    });
  }
  function logout() {
    run(async () => {
      await api("/auth/logout", "POST");
      dispatch(session(null));
      navigate("/");
    });
  }
  return <Dialog title="User settings" close={close}>
    <div className="identity">
      <Avatar person={user} size={52} />
      <div><strong>{user.username}</strong><p>{user.email}</p></div>
      <label className="icon-btn" title="Change picture"><Icon name="camera" />
        <input type="file" aria-label="Change picture" accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={e => {
            if (!e.target.files.length) return;
            const body = new FormData();
            body.append("image", e.target.files[0]);
            update("/auth/update_image", body);
          }} />
      </label>
    </div>
    <h3>Appearance</h3>
    <div className="themes">
      {["dark", "light", "purple"].map(name => <button key={name} data-theme={name} aria-pressed={user.theme === name}
        disabled={busy || (!unlocked && name !== "dark")} onClick={() => update("/users/" + user.id, { theme: name })}>
        <span />{name === "purple" ? "Purplicious" : name}
      </button>)}
    </div>
    <p>{unlocked ? "Leaving Mootro resets your theme to dark." : "Get Mootro for free to unlock Light and Purplicious."}</p>
    <button disabled={busy} className="mootro" onClick={() => update(`/users/${user.id}/mootro`, {
      mootro: unlocked ? "regular" : "mootro",
    })}>{unlocked ? "Leave Mootro" : "Get Mootro"}</button>
    <ErrorText>{error}</ErrorText>
    <footer><button className="delete" onClick={logout}>Log out</button><button className="subtle" onClick={close}>Done</button></footer>
  </Dialog>;
}

const editors = { server: ServerEditor, channel: ChannelEditor, member: MemberEditor,
  friends: AddFriend, person: Friend, settings: Settings };

export default function Editors({ type, ...props }) {
  const Editor = editors[type];
  return <Editor {...props} />;
}
