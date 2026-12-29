import React, { useEffect, useState } from "react";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import { resetPassword } from "../../lib/accountApi";
import "./Account.css";

const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Reset password | Bedtime Creations";
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    const token = new URLSearchParams(window.location.search).get("token");
    try {
      await resetPassword({ token, newPassword: password });
      setMessage("Password updated. You can sign in now.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <Header />
      <main className="account-page">
        <div className="account-card">
          <h1>Reset password</h1>
          <form className="account-form" onSubmit={onSubmit}>
            <label>
              New password
              <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            {error ? <p className="account-error">{error}</p> : null}
            {message ? <p className="account-ok">{message}</p> : null}
            <button className="btn" type="submit">Save password</button>
          </form>
          <div className="account-links">
            <a href="/signin">Back to sign in</a>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ResetPassword;
