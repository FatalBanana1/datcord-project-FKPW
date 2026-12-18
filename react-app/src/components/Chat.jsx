import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { api, useRequest, useResource } from "../store/api";
import { Action, Avatar, Confirm, Dialog, ErrorText, Icon } from "./UI";
import { canManage } from "./Workspace";
import "./chat.css";

function Content({ value, onLoad }) {
  const [failed, setFailed] = useState(false);
  if (!value) return null;
  const image = /^(?:\/api\/images\/[a-f0-9]+|https:\/\/[^\s]+)\.(?:png|jpe?g|gif|webp)(?:\?\S*)?$/i.test(value);
  if (image && !failed) return <a className="attachment" target="_blank" rel="noreferrer" href={value}>
    <img src={value} alt="Shared attachment" onLoad={onLoad} onError={() => setFailed(true)} referrerPolicy="no-referrer" />
  </a>;
  return <p>{value.split(/(https?:\/\/\S+)/g).map((part, i) => i % 2
    ? <a target="_blank" key={i} rel="noreferrer" href={part}>{part}</a> : part)}</p>;
}

function Message({ item, person, own, moderate, base, refresh, onLoad }) {
  const [edit, setEdit] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { busy, run, error } = useRequest();
  const endpoint = `${base}/${item.id}`;
  const created = new Date(item.created_at);
  function submit(e) {
    e.preventDefault();
    const message = e.currentTarget.message.value.trim();
    run(async () => {
      await api(endpoint, "PUT", { message });
      setEdit(false);
      refresh();
    });
  }

  return <article className="message">
    <Avatar person={person} size={40} />
    <div className="message-body">
      <header>
        <strong className={person.role}>{person.nickname || person.username}</strong>
        {person.role === "owner" && <Icon name="crown" />}
        <time dateTime={item.created_at} title={created.toLocaleString()}>
          {created.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
        </time>
        {Date.parse(item.updated_at) - created.getTime() > 10 && <small>Edited</small>}
      </header>
      {edit ? <form onSubmit={submit} className="inline-edit">
        <input aria-label="Edit message" autoFocus required name="message" maxLength={256} defaultValue={item.message}
          onKeyDown={e => { if (e.key === "Escape") setEdit(false); }} />
        <ErrorText>{error}</ErrorText>
        <button type="button" className="subtle compact" onClick={() => setEdit(false)}>Cancel</button>
        <button disabled={busy} className="primary compact">Save</button>
      </form> : <Content key={item.message} value={item.message} onLoad={onLoad} />}
    </div>
    {(own || moderate) && !edit && <div className="message-actions">
      {own && !item.message?.startsWith("/api/images/") && <Action label="Edit message" icon="pen" onClick={() => setEdit(true)} />}
      <Action label="Delete message" icon="trash-can" onClick={() => setDeleting(true)} />
    </div>}
    {deleting && <Confirm title="Delete message?" description="This permanently removes the message for everyone."
      action="Delete" close={() => setDeleting(false)} onConfirm={async () => { await api(endpoint, "DELETE"); refresh(); }} />}
  </article>;
}

function UploadPreview({ image, name, send, close, busy, error }) {
  const [preview, setPreview] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  return <Dialog title={`Send image to ${name}?`} close={close}>
    {preview && <img className="preview" alt={image.name} src={preview} />}
    <small>{image.name}</small>
    <ErrorText>{error}</ErrorText>
    <footer>
      <button type="button" className="subtle" disabled={busy} onClick={close}>Cancel</button>
      <button type="button" className="primary" disabled={busy} onClick={() => send(image)}>Send image</button>
    </footer>
  </Dialog>;
}

function Composer({ endpoint, name, sent }) {
  const [image, setImage] = useState(null);
  const [text, setText] = useState("");
  const file = useRef(null);
  const input = useRef(null);
  const { run, busy, error } = useRequest();
  function send(attachment) {
    if (busy || (!attachment && !text.trim())) return;
    run(async () => {
      if (attachment) {
        const body = new FormData();
        body.append("image", attachment);
        await api(endpoint, "POST", body);
        setImage(null);
      } else {
        await api(endpoint, "POST", { message: text.trim() });
        setText("");
      }
      sent();
      input.current?.focus();
    });
  }
  return <form className="composer" onSubmit={e => { e.preventDefault(); send(); }}>
    {image ? <UploadPreview {...{ image, name, send, busy, error }} close={() => setImage(null)} />
      : <ErrorText>{error}</ErrorText>}
    <div>
      <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={e => { if (e.target.files.length) setImage(e.target.files[0]); e.target.value = ""; }} />
      <Action label="Send an image" icon="circle-plus" disabled={busy} onClick={() => file.current.click()} />
      <textarea rows={1} ref={input} maxLength={256} aria-label={`Message ${name}`} placeholder={`Message ${name}`}
        readOnly={busy} value={text} onChange={e => setText(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }} />
      {text.length > 215 && <small>{256 - text.length}</small>}
      <button aria-label="Send message" className="icon-btn send" disabled={busy || !text.trim()}><Icon name="paper-plane" /></button>
    </div>
  </form>;
}

export default function Chat({ user, channel, friend, server, revision }) {
  const base = friend ? "/dms" : "/cms";
  const endpoint = `${base}/${friend?.id || channel.id}`;
  const history = friend ? endpoint : `/channels/${server.id}/${channel.id}/cms`;
  const name = friend ? "@" + friend.username : "#" + channel.name;
  const { data, error, refresh } = useResource(history, revision);
  const messages = data?.direct_message || data?.channel_message;
  const log = useRef(null);
  const following = useRef(true);

  function follow() {
    if (following.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }
  useLayoutEffect(follow, [messages]);
  return <section className="chat">
    <div className="history" role="log" aria-label={name} ref={log} onScroll={e => {
      const el = e.currentTarget;
      following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
    }}>
      <div className="history-inner">
        <div className="intro">
          {friend ? <Avatar person={friend} size={64} /> : <Icon name={channel.is_private ? "lock" : "hashtag"} />}
          <h2>{friend ? friend.username : `Welcome to ${name}!`}</h2>
          <p>{friend ? `This is the beginning of your conversation with ${friend.username}.` : `This is the start of ${name} in ${server.name}.`}</p>
        </div>
        <ErrorText>{error}</ErrorText>
        {!data && !error && <p>Loading messages…</p>}
        {messages?.map((item, i) => {
          const own = (friend ? item.sender_id : item.user_id) === user.id;
          const person = friend ? (own ? user : friend) : { ...item, id: item.user_id, nickname: item.sender_nickname };
          const date = new Date(item.created_at);
          const newDay = !i || date.toDateString() !== new Date(messages[i - 1].created_at).toDateString();
          return <div key={item.id}>
            {newDay && <div className="day">{date.toLocaleDateString([], { dateStyle: "long" })}</div>}
            <Message {...{ item, person, own, base, refresh }} moderate={canManage(server?.membership)} onLoad={follow} />
          </div>;
        })}
      </div>
    </div>
    <Composer {...{ endpoint, name }} sent={() => { following.current = true; refresh(); }} />
  </section>;
}
