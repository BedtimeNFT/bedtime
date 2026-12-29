import React, { useEffect, useState } from "react";
import { getSession } from "../../lib/accountApi";

const AccountNav = ({ onActivate }) => {
  const [label, setLabel] = useState("Sign in");
  const [href, setHref] = useState("/signin");

  useEffect(() => {
    let cancelled = false;
    getSession()
      .then((session) => {
        if (cancelled || !session?.user) return;
        setHref("/account");
        setLabel("Account");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <a className="nav-account" href={href} onClick={onActivate}>
      {label}
    </a>
  );
};

export default AccountNav;
