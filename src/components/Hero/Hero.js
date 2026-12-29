import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./Hero.css";

// Images
import BannerCloudBg from "../../assets/bannerclouds.webp";
import BannerGif1 from "../../assets/bannergif1.webp";
import BedtimeGif from "../../assets/Bedtime-Title.webp";
import LogoBoy from "../../assets/Logo_Boy.webp";
import MusicLogo from "../../assets/music.webp";
import { PLAYLIST, trackUrl } from "../../data/playlist";

const SESSION_KEY = "bedtime-music";
const MINIMIZE_KEY = "bedtime-music-minimized";

function readMinimized() {
  try {
    return localStorage.getItem(MINIMIZE_KEY) === "1";
  } catch (error) {
    return false;
  }
}

function writeMinimized(minimized) {
  try {
    localStorage.setItem(MINIMIZE_KEY, minimized ? "1" : "0");
  } catch (error) {
    /* private mode */
  }
}

function shuffle(tracks) {
  const copy = tracks.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }
  return copy;
}

const Hero = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [minimized, setMinimized] = useState(readMinimized);
  const [dockTop, setDockTop] = useState(76);
  const nowPlaying = currentTrack ? currentTrack.title : "";
  const audioRef = useRef(null);
  const orderRef = useRef([]);
  const indexRef = useRef(-1);
  const skipsRef = useRef(0);
  const stallRef = useRef(null);
  const startedRef = useRef(false);

  useEffect(() => {
    const header = document.querySelector(".site-header");
    if (!header) return undefined;
    const updateDockTop = () => {
      setDockTop(Math.ceil(header.getBoundingClientRect().bottom) + 8);
    };
    updateDockTop();
    window.addEventListener("resize", updateDockTop);
    return () => {
      window.removeEventListener("resize", updateDockTop);
    };
  }, []);

  const setMinimizedState = (next) => {
    setMinimized(next);
    writeMinimized(next);
  };

  const remember = (on) => {
    try {
      sessionStorage.setItem(SESSION_KEY, on ? "on" : "off");
    } catch (error) {
      /* private mode */
    }
  };

  const clearStall = () => {
    if (stallRef.current) {
      clearTimeout(stallRef.current);
      stallRef.current = null;
    }
  };

  const nextTrack = () => {
    indexRef.current += 1;
    if (indexRef.current >= orderRef.current.length) {
      const last = orderRef.current[orderRef.current.length - 1];
      orderRef.current = shuffle(PLAYLIST);
      if (PLAYLIST.length > 1 && orderRef.current[0] && last && orderRef.current[0].id === last.id) {
        orderRef.current.push(orderRef.current.shift());
      }
      indexRef.current = 0;
    }
    return orderRef.current[indexRef.current];
  };

  const armStall = () => {
    if (startedRef.current) return;
    clearStall();
    stallRef.current = setTimeout(() => {
      if (!startedRef.current) skipSilently();
    }, 8000);
  };

  const startTrack = (track) => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    startedRef.current = false;
    clearStall();
    audio.preload = "none";
    audio.src = trackUrl(track.id);
    setCurrentTrack(track);
    armStall();
    const pending = audio.play();
    if (pending && pending.catch) {
      pending.catch((error) => {
        if (error && error.name === "NotAllowedError") {
          clearStall();
          setIsPlaying(false);
          remember(false);
        }
      });
    }
  };

  const skipSilently = () => {
    skipsRef.current += 1;
    if (skipsRef.current > PLAYLIST.length) {
      clearStall();
      if (audioRef.current) audioRef.current.pause();
      setIsPlaying(false);
      remember(false);
      return;
    }
    startTrack(nextTrack());
  };

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      clearStall();
      audio.pause();
      setIsPlaying(false);
      remember(false);
      return;
    }
    remember(true);
    setIsPlaying(true);
    if (audio.currentSrc && nowPlaying && audio.paused && !audio.ended && audio.currentTime > 0) {
      clearStall();
      const pending = audio.play();
      if (pending && pending.catch) pending.catch(() => {});
      return;
    }
    if (indexRef.current < 0) {
      orderRef.current = shuffle(PLAYLIST);
      indexRef.current = 0;
    }
    skipsRef.current = 0;
    startTrack(orderRef.current[indexRef.current]);
  };

  const skip = (event) => {
    event.stopPropagation();
    skipsRef.current = 0;
    setIsPlaying(true);
    remember(true);
    startTrack(nextTrack());
  };

  const onPlaying = () => {
    startedRef.current = true;
    clearStall();
    skipsRef.current = 0;
    setIsPlaying(true);
  };

  const onEnded = () => {
    skipsRef.current = 0;
    startTrack(nextTrack());
  };

  const label = isPlaying ? "Pause music" : "Play music";

  return (
    <div className="banner" id="home">
      <div className="bannercenter">
      <img src={LogoBoy} alt="Logo Boy" className="logonav" width={400} height={400} loading="eager" decoding="async" />
        <div
          className={minimized ? "music-dock is-minimized" : "music-dock"}
          style={{
            top: `calc(${dockTop}px + env(safe-area-inset-top, 0px))`,
          }}
        >
          {minimized ? (
            <button
              className={isPlaying ? "musicbtn is-on" : "musicbtn"}
              type="button"
              onClick={() => setMinimizedState(false)}
              aria-expanded="false"
              aria-label="Expand music player"
              title={nowPlaying ? `Now playing: ${nowPlaying}` : "Expand music player"}
            >
              <img width="50" height="50" src={MusicLogo} alt="" loading="eager" decoding="async" />
            </button>
          ) : (
            <>
              {currentTrack ? (
                <div className="now-playing">
                  <Link
                    to="/music"
                    className="now-playing-info"
                    title={`Now playing: ${currentTrack.title}${currentTrack.artist ? ` by ${currentTrack.artist}` : ""}. See all songs`}
                  >
                    <span className="now-playing-label">Now playing</span>
                    <span className="now-playing-title">{currentTrack.title}</span>
                    {currentTrack.artist ? (
                      <span className="now-playing-artist">{currentTrack.artist}</span>
                    ) : null}
                  </Link>
                  <button type="button" onClick={skip} aria-label="Next song">
                    Next
                  </button>
                </div>
              ) : (
                <Link to="/music" className="music-page-link" aria-label="Open the Music page">
                  Music
                </Link>
              )}
              <button
                className={isPlaying ? "musicbtn is-on" : "musicbtn"}
                type="button"
                onClick={toggleMusic}
                aria-pressed={isPlaying}
                aria-label={label}
                title={nowPlaying ? `Now playing: ${nowPlaying}` : label}
              >
                <img width="50" height="50" src={MusicLogo} alt="" loading="eager" decoding="async" />
              </button>
              <button
                className="music-minimize"
                type="button"
                onClick={() => setMinimizedState(true)}
                aria-expanded="true"
                aria-label="Minimize music player"
                title="Minimize music player"
              >
                –
              </button>
            </>
          )}
        </div>

        <audio
          ref={audioRef}
          preload="none"
          onPlaying={onPlaying}
          onProgress={armStall}
          onEnded={onEnded}
          onError={() => {
            const audio = audioRef.current;
            if (!audio || !audio.error || audio.error.code === 1) return;
            skipSilently();
          }}
        />
        <img
          src={BannerCloudBg}
          alt="Banner Background2"
          className="banerimg2"
          width={1800}
          height={1200}
          loading="eager"
          decoding="async"
        />
        <img src={BannerGif1} alt="Banner Main gif" className="banerimg2" width={1800} height={1200} loading="eager" fetchpriority="high" decoding="async" />
        <img src={BedtimeGif} alt="BedTime gif" className="banerimg" width={2000} height={993} loading="eager" fetchpriority="high" decoding="async" />
        <p className="bannerdisc">
          Bedtime Creations are NFTs on Ethereum, living in the Lucid Realm, a
          dream world of floating islands. Five factions share that world:
          Woodlanders, Candymen, Demons, Frostlanders, and Mystics. The live
          collection is 3,001 NFTs.
          <br />
          <br />
          Scroll to explore the Lucid Realm.
        </p>
      </div>
    </div>
  );
};

export default Hero;
