import React from "react";

const LABELS = {
  DATABASE_URL: "Postgres connection string from Neon or another Vercel Marketplace database",
  BETTER_AUTH_SECRET: "Random secret, at least 32 characters",
};

const NotConfigured = ({ missing = [] }) => {
  return (
    <div className="account-card">
      <h1>Create your Bedtime account</h1>
      <p className="account-lead">
        Accounts are not configured on this deployment yet. The rest of the site is unchanged.
      </p>
      <p className="account-note">John needs to add these environment variables, then redeploy:</p>
      <ul>
        {(missing.length ? missing : ["DATABASE_URL", "BETTER_AUTH_SECRET"]).map((key) => (
          <li key={key}>
            <strong>{key}</strong>
            {LABELS[key] ? ` — ${LABELS[key]}` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default NotConfigured;
