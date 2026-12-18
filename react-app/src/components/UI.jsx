import { useEffect, useRef, useState } from "react";
import { useRequest } from "../store/api";
import pythonLogo from "@fortawesome/fontawesome-free/svgs/brands/python.svg";
import jsLogo from "@fortawesome/fontawesome-free/svgs/brands/js.svg";
import datcordLogo from "../assets/favicon.png";

// Reuse the existing profile art and packaged logos for retired demo image URLs.
const demoIcons = {
  "fatalbanana_icon.png": { src: "https://wr-test-bucket-1.s3.amazonaws.com/user+seeds/fatalbanana.png" },
  "python-programming-language.png": { src: pythonLogo, color: "#70c4ff" },
  "Javascript-JS.png": { src: jsLogo, color: "#f6d84f" },
  "1075539563784704060/favicon.png": { src: datcordLogo },
};

export function Icon({ name }) {
  return <i aria-hidden="true" className={`fa-solid fa-${name}`} />;
}

export function Action({ label, icon, className = "", ...props }) {
  return <button type="button" title={label} aria-label={label} className={`icon-btn ${className}`} {...props}>
    <Icon name={icon} />
  </button>;
}

export function Avatar({ person, size = 36 }) {
  const [failed, setFailed] = useState("");
  const name = person.nickname || person.username || person.name;
  const demo = person.icon_url && Object.entries(demoIcons).find(([suffix]) => person.icon_url.endsWith("/" + suffix))?.[1];
  const url = demo?.src || person.display_pic || person.icon_url;
  const initials = name.split(/[\s_-]+/).filter(Boolean).slice(0, 2).map(word => word[0]).join("");
  const hue = ((person.user_id || person.id) * 137 + 205) % 360;
  return <span className="avatar" aria-hidden="true" style={{
    width: size, height: size, fontSize: size * .39, backgroundColor: demo?.color || `hsl(${hue} 42% 42%)`,
  }}>
    {url && failed !== url
      ? <img style={demo?.color ? { width: "60%", height: "60%", objectFit: "contain" } : undefined} alt="" src={url} referrerPolicy="no-referrer" onError={() => setFailed(url)} />
      : initials.toUpperCase()}
  </span>;
}

export function Search({ label, value, onChange }) {
  return <label className="search">
    <Icon name="magnifying-glass" />
    <input type="search" aria-label={label} placeholder={label} value={value}
      onChange={e => onChange(e.target.value)} />
  </label>;
}

export function ErrorText({ children }) {
  return children && <p role="alert" className="error">{children}</p>;
}

export function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={close}
    onClick={e => { if (e.target === ref.current) close(); }}>
    <div className="dialog-content">
      <header><h2>{title}</h2><Action icon="xmark" label="Close" onClick={close} /></header>
      {children}
    </div>
  </dialog>;
}

export function Confirm({ title, description, action, close, onConfirm }) {
  const { run, busy, error } = useRequest();
  return <Dialog title={title} close={close}>
    <p>{description}</p>
    <ErrorText>{error}</ErrorText>
    <footer>
      <button className="subtle" onClick={close}>Cancel</button>
      <button className="danger" disabled={busy} onClick={() => run(async () => {
        await onConfirm();
        close();
      })}>{action}</button>
    </footer>
  </Dialog>;
}

export function Field({ label, required, multiline, ...props }) {
  const Tag = multiline ? "textarea" : "input";
  return <label className="field">
    <span>{label}{required && <b aria-hidden="true"> *</b>}</span>
    <Tag required={required} {...props} />
  </label>;
}
