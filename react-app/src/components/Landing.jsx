import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { session } from "../store";
import { api, useRequest } from "../store/api";
import { Dialog, ErrorText, Field, Icon } from "./UI";
import logo from "../assets/datcord_logo_full.svg";
import left from "../assets/splash_left.svg";
import right from "../assets/splash_right.svg";
import detail from "../assets/splash_detail_01.svg";
import wasiq from "../assets/wasiq-banner.png";
import peter from "../assets/peter-banner.png";
import keenly from "../assets/keenly-banner.png";
import fahd from "../assets/fahd-banner.png";
import "./landing.css";

const team = [
  ["Wasiq Rashid", wasiq, "FatalBanana1", "wasiq-rashid-fsd"],
  ["Peter Nguyen", peter, "ipetpandas", "nguyenpeterviet"],
  ["Keenly Chung", keenly, "keenlyhere", "keenly-chung-b10485257"],
  ["Fahd Ahsan", fahd, "Dhaaaf", "fahdahsan"],
];

const demos = [
  ["Dhaf", "Admin", "fahd@gmail.com", "password"],
  ["supadupa", "Member with Mootro", "supa@gmail.com", "password4"],
  ["choco", "Pending member", "choco@gmail.com", "password3"],
];

function Demos({ close }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { busy, error, run } = useRequest();
  function login(email, password) {
    run(async () => {
      const user = await api("/auth/login", "POST", { email, password });
      dispatch(session(user));
      navigate("/channels/1/14");
    });
  }
  return <Dialog title="Choose a demo account" close={close}>
    <p>Explore Papertalk from three different roles. These accounts are shared.</p>
    {demos.map(([name, role, email, password]) =>
      <button key={email} className="demo-row" disabled={busy} onClick={() => login(email, password)}>
        <strong>{name}</strong><span>{role}</span><Icon name="arrow-right" />
      </button>)}
    <ErrorText>{error}</ErrorText>
  </Dialog>;
}

export function Landing({ user }) {
  const [demo, setDemo] = useState(false);
  return <main className="landing">
    <section className="hero">
      <nav>
        <img className="wordmark" alt="Datcord" src={logo} />
        <div><a href="#features">Features</a><a href="#meet-devs">Meet the team</a>
          <a href="https://github.com/FatalBanana1/datcord-project-FKPW">GitHub</a></div>
        <Link className="pill white" to={user ? "/channels/@me" : "/login"}>{user ? "Open Datcord" : "Log in"}</Link>
      </nav>
      <div className="hero-copy">
        <h1>Imagine a place…</h1>
        <p>Where the study group, the game night crew, and your closest friends are all just a channel away.</p>
        <div className="cta">
          {user ? <Link className="pill ink" to="/channels/@me">Open Datcord</Link> : <>
            <button className="pill white" onClick={() => setDemo(true)}><Icon name="bolt" /> Try the demo</button>
            <Link className="pill ink" to="/register">Create an account</Link>
          </>}
        </div>
      </div>
      <img className="scene left" src={left} alt="" />
      <img className="scene right" src={right} alt="" />
    </section>
    <section className="feature" id="features">
      <img loading="lazy" src={detail} alt="A server with separate channels for different interests" />
      <div>
        <h2>A channel for every conversation</h2>
        <p>Keep study notes in one channel and weekend plans in another. Make a server for your group, join a community, or message a friend directly.</p>
        <Link to={user ? "/gotMilk" : "/register"}>{user ? "Explore servers" : "Get started"} <Icon name="arrow-right" /></Link>
      </div>
    </section>
    <section className="team" id="meet-devs">
      <h2>Meet the developers</h2>
      <div>{team.map(([name, image, github, linkedin]) => <article key={name}>
        <img loading="lazy" src={image} alt="" />
        <h3>{name}</h3>
        <a href={`https://github.com/${github}`}>GitHub</a>
        <a href={`https://www.linkedin.com/in/${linkedin}/`}>LinkedIn</a>
      </article>)}</div>
    </section>
    <footer><img src={logo} alt="Datcord" className="wordmark" />
      <span>Built with React, Redux, Flask and Socket.IO</span></footer>
    {demo && <Demos close={() => setDemo(false)} />}
  </main>;
}

export function Auth({ register }) {
  const [demo, setDemo] = useState(false);
  const dispatch = useDispatch();
  const { run, error, busy } = useRequest();
  function submit(e) {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    run(async () => {
      const user = await api(register ? "/auth/signup" : "/auth/login", "POST", body);
      dispatch(session(user));
    });
  }
  return <main className="auth">
    <Link to="/"><img src={logo} alt="Datcord home" className="wordmark" /></Link>
    <form key={String(register)} onSubmit={submit} className="dialog-content">
      <h1>{register ? "Create an account" : "Welcome back!"}</h1>
      {register && <Field label="Username" autoComplete="username" minLength={2} maxLength={40} name="username" required />}
      <Field label="Email" type="email" name="email" autoComplete="email" maxLength={255} required />
      <Field label="Password" name="password" type="password" minLength={register ? 8 : 1} maxLength={256}
        placeholder={register ? "8 characters or more" : ""} autoComplete={register ? "new-password" : "current-password"} required />
      {register && <>
        <Field label="Profile picture" name="image" type="file" accept="image/png,image/jpeg,image/gif,image/webp" />
        <Field label="Or use an image URL" name="display_pic" type="url" placeholder="https://" />
      </>}
      <ErrorText>{error}</ErrorText>
      <button disabled={busy} className="primary">{register ? "Create account" : "Log in"}</button>
      <div><Link to={register ? "/login" : "/register"}>{register ? "Already registered? Log in" : "Create an account"}</Link>
        <button className="link" type="button" onClick={() => setDemo(true)}>Try the demo</button></div>
    </form>
    {demo && <Demos close={() => setDemo(false)} />}
  </main>;
}
