import React, { useEffect, useState } from "react";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import NotConfigured from "./NotConfigured";
import { getAccountStatus, signIn, signInGoogle } from "../../lib/accountApi";
import "./Account.css";

const SignIn = () => {
  const [status, setStatus] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Sign in | Bedtime Creations";
    getAccountStatus()
      .then(setStatus)
      .catch(() => setStatus({ configured: true, error: "Could not reach the account service." }));
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      await signIn({ email, password });
      window.location.href = "/account";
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
            <h1>Sign in</h1>
            <p className="account-error">{status.error}</p>
          </div>
        ) : (
          <div className="account-card">
            <h1>Sign in</h1>
            <p className="account-lead">Use the email on your Bedtime account.</p>
            <form className="account-form" onSubmit={onSubmit}>
              <label>
                Email
                <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </label>
              <label>
                Password
                <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </label>
              {error ? <p className="account-error">{error}</p> : null}
              <div className="account-actions">
                <button className="btn" type="submit">Sign in</button>
                {status?.googleEnabled ? (
                  <button className="btn btn-secondary" type="button" onClick={onGoogle}>
                    Continue with Google
                  </button>
                ) : null}
              </div>
            </form>
            <div className="account-links">
              <a href="/signup">Create your Bedtime account</a>
              <a href="/forgot-password">Forgot password?</a>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default SignIn;
