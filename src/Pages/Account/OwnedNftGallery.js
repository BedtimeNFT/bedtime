import React, { useEffect, useMemo, useRef, useState } from "react";
import { defaultNftName, loadNftMedia, nftMatchesQuery } from "./nftMedia";

const PAGE_SIZE = 24;

function NftCard({ nft, view }) {
  const [name, setName] = useState(defaultNftName(nft));
  const [image, setImage] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadNftMedia(nft).then((media) => {
      if (cancelled) return;
      if (media.name) setName(media.name);
      if (media.image) setImage(media.image);
    });
    return () => {
      cancelled = true;
    };
  }, [nft]);

  return (
    <article className={view === "list" ? "nft-card nft-card-list" : "nft-card"}>
      <div className="nft-thumb">
        {image ? (
          <img src={image} alt={name} loading="lazy" decoding="async" />
        ) : (
          <span className="nft-thumb-fallback">#{nft.tokenId}</span>
        )}
      </div>
      <div className="nft-card-meta">
        <strong>{name}</strong>
        <span>#{nft.tokenId}</span>
      </div>
    </article>
  );
}

const OwnedNftGallery = ({ items }) => {
  const [view, setView] = useState("grid");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const scrollRef = useRef(null);
  const sentinelRef = useRef(null);

  const filtered = useMemo(() => {
    return items.filter((nft) => nftMatchesQuery(nft, query));
  }, [items, query]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [query, view, items]);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || !hasMore) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setVisibleCount(filtered.length);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((count) => Math.min(count + PAGE_SIZE, filtered.length));
        }
      },
      { root, rootMargin: "160px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filtered.length, hasMore, visibleCount]);

  const total = items.length;
  const shown = filtered.length;
  const countLabel =
    query.trim() && shown !== total
      ? `${shown} of ${total} items`
      : `${total} ${total === 1 ? "item" : "items"}`;

  return (
    <div className="nft-gallery">
      <div className="nft-gallery-toolbar">
        <p className="nft-gallery-count">{countLabel}</p>
        <label className="nft-gallery-search">
          <span className="sr-only">Search by name or token ID</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name or #"
          />
        </label>
        <div className="nft-gallery-toggle" role="group" aria-label="NFT view">
          <button
            type="button"
            className={view === "grid" ? "is-active" : ""}
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
          >
            Grid
          </button>
          <button
            type="button"
            className={view === "list" ? "is-active" : ""}
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            List
          </button>
        </div>
      </div>
      {shown === 0 ? (
        <p className="account-note">No matching NFTs.</p>
      ) : (
        <div className="nft-gallery-scroll" ref={scrollRef}>
          <div className={view === "list" ? "nft-gallery-list" : "nft-gallery-grid"}>
            {visible.map((nft) => (
              <NftCard nft={nft} view={view} key={`${nft.contract}-${nft.tokenId}`} />
            ))}
          </div>
          {hasMore ? <div className="nft-gallery-sentinel" ref={sentinelRef} /> : null}
        </div>
      )}
    </div>
  );
};

export default OwnedNftGallery;
