import React, { useEffect, useState } from "react";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import NotConfigured from "./NotConfigured";
import { checkUsername, getAccountStatus, signInGoogle, signUp } from "../../lib/accountApi";
import "./Account.css";

const SignUp = () => {
  const [status, setStatus] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [availability, setAvailability] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.title = "Create your Bedtime account";
    getAccountStatus()
      .then(setStatus)
      .catch(() => setStatus({ configured: true, error: "Could not reach the account service." }));
  }, []);

  useEffect(() => {
    if (!username) {
      setAvailability("");
      return undefined;
    }
    const timer = setTimeout(() => {
      checkUsername(username)
        .then((result) => {
          setAvailability(result.available ? "Username is available." : result.error || "Username is taken.");
        })
        .catch((err) => setAvailability(err.message));
    }, 250);
    return () => clearTimeout(timer);
  }, [username]);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      await signUp({ email, password, username });
      setDone(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function onGoogle() {
    setError("");
    try {
      const result = await signInGoogle();
      if (result.url) window.location.href = result.url;
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <Header />
      <main className="account-page">
        {status && !status.configured ? (
          <NotConfigured missing={status.missing} />
        ) : status?.error ? (
          <div className="account-card">
            <h1>Create your Bedtime account</h1>
            <p className="account-error">{status.error}</p>
          </div>
        ) : (
          <div className="account-card">
            <h1>Create your Bedtime account</h1>
            <p className="account-lead">
              Every account is keyed to your email. Pick a public username for the game. Your email stays private.
            </p>
            {done ? (
              <p className="account-ok">
                {status?.mailSink
                  ? "Account created. Email is in test mode, so ask the test admin for your verification link. You can use the website now, and the game after verification."
                  : "Check your email to verify the account. You can use the website after signing in, and the game after verification."}{" "}
                <a href="/account">Go to your account</a>
              </p>
            ) : (
              <form className="account-form" onSubmit={onSubmit}>
                <label>
                  Email
                  <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </label>
                <label>
                  Password
                  <input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
                </label>
                <label>
                  Username
                  <input value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} maxLength={16} required />
                </label>
                {availability ? <p className="account-note">{availability}</p> : null}
                {error ? <p className="account-error">{error}</p> : null}
                <div className="account-actions">
                  <button className="btn" type="submit">Create account</button>
                  {status?.googleEnabled ? (
                    <button className="btn btn-secondary" type="button" onClick={onGoogle}>
                      Continue with Google
                    </button>
                  ) : null}
                </div>
              </form>
            )}
            <div className="account-links">
              <a href="/signin">Already have an account?</a>
              <a href="/">Back home</a>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default SignUp;
