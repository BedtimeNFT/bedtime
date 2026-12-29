import React, { useEffect, useState } from "react";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import { getAccountStatus, requestPasswordReset } from "../../lib/accountApi";
import "./Account.css";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [testMail, setTestMail] = useState(false);

  useEffect(() => {
    document.title = "Forgot password | Bedtime Creations";
    getAccountStatus().then((status) => setTestMail(Boolean(status.mailSink))).catch(() => {});
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      await requestPasswordReset(email);
      setMessage(
        testMail
          ? "Email is in test mode. Ask the test admin for your reset link."
          : "If that email has an account, a reset link is on the way."
      );
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <Header />
      <main className="account-page">
        <div className="account-card">
          <h1>Forgot password</h1>
          <form className="account-form" onSubmit={onSubmit}>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            {error ? <p className="account-error">{error}</p> : null}
            {message ? <p className="account-ok">{message}</p> : null}
            <button className="btn" type="submit">Send reset link</button>
          </form>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ForgotPassword;
