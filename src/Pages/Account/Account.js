import React, { Suspense, lazy, useEffect, useState } from "react";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import NotConfigured from "./NotConfigured";
import {
  getAccountStatus,
  getMe,
  getNfts,
  saveFaction,
  saveProfile,
  saveUsername,
  sendVerificationEmail,
  signOut,
  unlinkWallet,
} from "../../lib/accountApi";
import "./Account.css";

const WalletLinkPanel = lazy(() => import("./WalletLinkPanel"));

const Account = () => {
  const [status, setStatus] = useState(null);
  const [me, setMe] = useState(null);
  const [nfts, setNfts] = useState(null);
  const [displayName, setDisplayName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [username, setUsername] = useState("");
  const [faction, setFaction] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [disconnecting, setDisconnecting] = useState(false);

  async function refresh() {
    const data = await getMe();
    setMe(data);
    setDisplayName(data.user.displayName || "");
    setAvatar(data.user.avatar || "");
    setUsername(data.user.username || "");
    setFaction(data.user.faction || "");
    const owned = await getNfts().catch(() => null);
    setNfts(owned);
  }

  useEffect(() => {
    document.title = "Account | Bedtime Creations";
    getAccountStatus()
      .then(async (next) => {
        setStatus(next);
        if (!next.configured) return;
        try {
          await refresh();
        } catch {
          window.location.href = "/signin";
        }
      })
      .catch(() => setStatus({ configured: true, error: "Could not reach the account service." }));
  }, []);

  async function onSaveProfile(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await saveProfile({ displayName, avatar });
      setMessage("Profile saved.");
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function onSaveFaction(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await saveFaction(faction);
      setMessage("Faction saved.");
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function onSaveUsername(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await saveUsername(username);
      setMessage("Username saved.");
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function onAvatarFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAvatar(String(reader.result || ""));
    reader.readAsDataURL(file);
  }

  async function onUnlink(addresses) {
    if (disconnecting || addresses.length === 0) return;
    const prompt = addresses.length === 1
      ? "Disconnect this wallet? Its NFTs and companions will no longer appear on this account or in the game. The NFTs stay in your wallet."
      : "Disconnect all linked wallets? Their NFTs and companions will no longer appear on this account or in the game. The NFTs stay in your wallets.";
    if (!window.confirm(prompt)) return;
    setError("");
    setMessage("");
    setDisconnecting(true);
    try {
      for (const address of addresses) {
        const result = await unlinkWallet(address);
        const matches = (value) => String(value || "").toLowerCase() === address.toLowerCase();
        setMe((current) => ({
          ...current,
          wallets: result?.wallets || (current.wallets || []).filter((wallet) => !matches(wallet.address)),
        }));
        setNfts((current) => {
          if (!current) return current;
          const next = { ...current };
          for (const key of ["creations", "companions", "islandDeeds"]) {
            if (Array.isArray(current[key])) next[key] = current[key].filter((nft) => !matches(nft.wallet));
          }
          return next;
        });
      }
      setMessage("Wallet disconnected.");
      try {
        await refresh();
      } catch {
        setError("Wallet disconnected, but the account page could not refresh. Reload the page to see the latest account details.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setDisconnecting(false);
    }
  }

  async function onSignOut() {
    await signOut().catch(() => {});
    window.location.href = "/";
  }

  const user = me?.user;

  return (
    <div>
      <Header />
      <main className="account-page">
        {status && !status.configured ? (
          <NotConfigured missing={status.missing} />
        ) : status?.error ? (
          <div className="account-card">
            <h1>Your Bedtime account</h1>
            <p className="account-error">{status.error}</p>
          </div>
        ) : (
          <div className="account-card">
            <h1>Your Bedtime account</h1>
            {user ? (
              <>
                <p className="account-lead">
                  Signed in as {user.email}. Other players only see your username.
                </p>
                {!user.emailVerified ? (
                  <p className="account-error">
                    You'll be approved automatically in about 30 seconds. You can use the website now, and log into the game in a moment.{" "}
                    <button
                      className="btn btn-secondary"
                      type="button"
                      onClick={() =>
                        sendVerificationEmail(user.email)
                          .then(() =>
                            setMessage(
                              "You'll be approved automatically in about 30 seconds. You can use the website now, and log into the game in a moment."
                            )
                          )
                          .catch((err) => setError(err.message))
                      }
                    >
                      Check again
                    </button>
                  </p>
                ) : (
                  <p className="account-ok">Email verified.</p>
                )}
                {error ? <p className="account-error">{error}</p> : null}
                {message ? <p className="account-ok">{message}</p> : null}

                <section className="account-section">
                  <h2>Profile</h2>
                  <form className="account-form" onSubmit={onSaveProfile}>
                    {avatar ? <img className="avatar-preview" src={avatar} alt="" /> : null}
                    <label>
                      Display name
                      <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} />
                    </label>
                    <label>
                      Avatar URL
                      <input value={avatar.startsWith("data:") ? "" : avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="https://" />
                    </label>
                    <label>
                      Or upload a small image
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onAvatarFile} />
                    </label>
                    <button className="btn" type="submit">Save profile</button>
                  </form>
                </section>

                <section className="account-section">
                  <h2>Faction</h2>
                  <form className="account-form" onSubmit={onSaveFaction}>
                    <label>
                      Faction
                      <select value={faction} onChange={(e) => setFaction(e.target.value)}>
                        <option value="">Not chosen yet</option>
                        <option value="woodlanders">Woodlanders</option>
                        <option value="frostlanders">Frostlanders</option>
                        <option value="candymen">Candymen</option>
                        <option value="mystic">Mystics</option>
                        <option value="demons">Demons</option>
                      </select>
                    </label>
                    <p className="account-note">
                      You can leave this unset until you pick a faction in the game. The first pick is free. Later changes have a 30-day cooldown.
                    </p>
                    {user.factionCooldownMs > 0 ? (
                      <p className="account-note">You can change your faction again after the 30-day cooldown.</p>
                    ) : null}
                    <button className="btn" type="submit" disabled={!faction}>Save faction</button>
                  </form>
                </section>

                <section className="account-section">
                  <h2>Username</h2>
                  <form className="account-form" onSubmit={onSaveUsername}>
                    <label>
                      Public username
                      <input value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} maxLength={16} />
                    </label>
                    {user.usernameCooldownMs > 0 ? (
                      <p className="account-note">You can change your username again after the 14-day cooldown.</p>
                    ) : null}
                    <button className="btn" type="submit">Save username</button>
                  </form>
                </section>

                <section className="account-section">
                  <h2>Wallets</h2>
                  <p className="account-note">
                    Linking uses a free signature only. No transaction is sent, and nothing is spent.
                  </p>
                  {(me.wallets || []).map((wallet) => (
                    <div className="wallet-row" key={wallet.address}>
                      <span>{wallet.address}</span>
                    </div>
                  ))}
                  <Suspense fallback={<p className="account-note">Loading wallet options…</p>}>
                    <WalletLinkPanel
                      linkedWallets={me.wallets || []}
                      disconnecting={disconnecting}
                      onDisconnect={onUnlink}
                      onLinked={async () => {
                        setError("");
                        setMessage("Wallet linked. No transaction was sent.");
                        await refresh();
                      }}
                      onError={(text) => {
                        setMessage("");
                        setError(text);
                      }}
                    />
                  </Suspense>
                </section>

                <section className="account-section">
                  <h2>Owned NFTs</h2>
                  {!nfts ? <p className="account-note">Link a wallet to see NFTs.</p> : null}
                  {nfts?.warnings?.map((warning) => (
                    <p className="account-note" key={warning}>{warning}</p>
                  ))}
                  {["creations", "companions", "islandDeeds"].map((key) => (
                    <div key={key}>
                      <p className="account-note">
                        <strong>
                          {key === "creations" ? "Bedtime Creations" : key === "companions" ? "Bedtime Companions" : "Island deeds"}
                        </strong>
                      </p>
                      {(nfts?.[key] || []).length === 0 ? <p className="account-note">None found.</p> : null}
                      {(nfts?.[key] || []).map((nft) => (
                        <div className="nft-row" key={`${nft.contract}-${nft.tokenId}`}>
                          #{nft.tokenId} · {nft.wallet}
                        </div>
                      ))}
                    </div>
                  ))}
                </section>

                <div className="account-actions">
                  <button className="btn btn-secondary" type="button" onClick={onSignOut}>Sign out</button>
                </div>
              </>
            ) : (
              <p className="account-note">Loading account…</p>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Account;
