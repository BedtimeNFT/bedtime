import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import { PLAYLIST, trackUrl, downloadUrl } from "../../data/playlist";
import "./Music.css";

// ---------------------------------------------------------------------------
// Future paid downloads (not built yet):
// A track can get an optional `price` in src/data/playlist.js, for example
//   { title: "...", id: "...", price: { amount: 1.99, currency: "USD" } }
// While `price` is missing/null, Download is a free download through /api/music.
// To charge later, change `onDownloadClick` below so that, when track.price is
// set, it opens the chosen checkout (Shopify product/checkout link, or a crypto
// payment) instead of following the download link, and only serve the file
// after payment is confirmed (e.g. a signed, expiring download link from the API).
// ---------------------------------------------------------------------------
function isPaid(track) {
  return Boolean(track.price && track.price.amount > 0);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const Music = () => {
  const audioRef = useRef(null);
  const [activeId, setActiveId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState({ current: 0, duration: 0 });
  const [errorId, setErrorId] = useState(null);

  useEffect(() => {
    const previous = document.title;
    document.title = "Music | Bedtime Creations";
    window.scrollTo(0, 0);
    return () => {
      document.title = previous;
    };
  }, []);

  const toggleTrack = (track) => {
    const audio = audioRef.current;
    if (!audio) return;
    setErrorId(null);
    if (activeId === track.id) {
      if (audio.paused) {
        const pending = audio.play();
        if (pending && pending.catch) pending.catch(() => {});
      } else {
        audio.pause();
      }
      return;
    }
    audio.src = trackUrl(track.id);
    setActiveId(track.id);
    setProgress({ current: 0, duration: 0 });
    const pending = audio.play();
    if (pending && pending.catch) pending.catch(() => {});
  };

  const onDownloadClick = (event, track) => {
    if (isPaid(track)) {
      // Paid-download hook: send the visitor to checkout instead (see note above).
      event.preventDefault();
    }
  };

  const activeTrack = PLAYLIST.find((track) => track.id === activeId) || null;

  return (
    <div className="music-page">
      <Header />
      <main className="section music-main">
        <p className="kicker">Bedtime Creations</p>
        <h1 className="music-heading">Music</h1>
        <p className="lede">
          Songs from the Lucid Realm. Press play to listen, or download a track to keep.
        </p>

        <ol className="track-list">
          {PLAYLIST.map((track, index) => {
            const active = activeId === track.id;
            const playing = active && isPlaying;
            const paid = isPaid(track);
            return (
              <li key={track.id} className={active ? "track is-active" : "track"}>
                <button
                  type="button"
                  className="track-play"
                  onClick={() => toggleTrack(track)}
                  aria-label={`${playing ? "Pause" : "Play"} ${track.title}`}
                  aria-pressed={playing}
                >
                  {playing ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <rect x="6" y="5" width="4" height="14" rx="1" />
                      <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
                    </svg>
                  )}
                </button>
                <div className="track-meta">
                  <span className="track-title">
                    <span className="track-number">{index + 1}.</span> {track.title}
                  </span>
                  {track.artist ? <span className="track-artist">{track.artist}</span> : null}
                  {active ? (
                    <span className="track-progress" aria-hidden="true">
                      <span
                        className="track-progress-bar"
                        style={{
                          width: progress.duration
                            ? `${Math.min(100, (progress.current / progress.duration) * 100)}%`
                            : "0%",
                        }}
                      />
                    </span>
                  ) : null}
                  {errorId === track.id ? (
                    <span className="track-error">This track could not be loaded. Try again.</span>
                  ) : null}
                </div>
                <div className="track-side">
                  {active && progress.duration ? (
                    <span className="track-time">
                      {formatTime(progress.current)} / {formatTime(progress.duration)}
                    </span>
                  ) : null}
                  <a
                    className="track-download"
                    href={downloadUrl(track)}
                    download={track.fileName || `${track.title}.mp3`}
                    onClick={(event) => onDownloadClick(event, track)}
                    aria-label={`Download ${track.title}`}
                  >
                    {paid ? `${track.price.currency || "$"}${track.price.amount}` : "Download"}
                  </a>
                </div>
              </li>
            );
          })}
        </ol>

        <p className="music-back">
          <Link to="/">&larr; Back to the Lucid Realm</Link>
        </p>
      </main>

      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(event) => {
          const audio = event.currentTarget;
          setProgress({ current: audio.currentTime, duration: audio.duration || 0 });
        }}
        onLoadedMetadata={(event) => {
          const audio = event.currentTarget;
          setProgress({ current: audio.currentTime, duration: audio.duration || 0 });
        }}
        onError={() => {
          const audio = audioRef.current;
          if (!audio || !audio.error || audio.error.code === 1 || !activeId) return;
          setErrorId(activeId);
          setIsPlaying(false);
        }}
      />
      <span className="sr-only" aria-live="polite">
        {activeTrack ? `${isPlaying ? "Playing" : "Paused"}: ${activeTrack.title}` : ""}
      </span>
      <Footer />
    </div>
  );
};

export default Music;
