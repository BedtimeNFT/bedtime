import React, { useEffect, useRef, useState } from "react";
import "./Map.css";
import AOS from "aos";
import Mapbg from "../../assets/mapbg.webp";
import Mapfrostland from "../../assets/map-frostland.webp";
import MapMystics from "../../assets/map-mystics.webp";
import MapWoodland from "../../assets/map-woodland.webp";
import MapDemons from "../../assets/map-demons.webp";
import MapCandyLand from "../../assets/map-candyland.webp";
import { LUCID_PORTAL_VIDEO_ID } from "../../lucidPortal";

const MYSTICS_COPY =
  "The Mystical region is a place of exceptional power. It is home to the Mystics, guardians of The Lucid Realm. In this region there exists a variety of enchanted places and sanctums including the Ritual Altar, the Old Fort, the Titan Tower, and most importantly, the Lucid Gates - a place where the sacred portals can be found. These portals have been used by Mystics for ages to travel to any region at any time. This land is known for its purity; even the waters found here have extraordinary cleansing abilities. The Mystic’s floating village holds numerous artifacts including the Amarak, a key source of all ethereal forces in the Lucid Realm. One can only imagine what would happen if the Amarak were to end up in the wrong hands.";

// Paint order is bottom to top. Hit testing walks this list in reverse.
const REGIONS = [
  {
    id: "frostlanders",
    className: "mapfimg",
    src: Mapfrostland,
    alt: "Frostlanders region",
    width: 1353,
    height: 462,
    title: "Frostlanders",
    body: "Cold resolve, iron will. Tank-built survivors of the frozen wastes, the Frostlanders hold the icy north of the Lucid Realm.",
  },
  {
    id: "mystics",
    className: "mapmimg",
    src: MapMystics,
    alt: "Mystics region",
    width: 1506,
    height: 534,
    title: "Mystical Region",
    body: MYSTICS_COPY,
  },
  {
    id: "woodlanders",
    className: "mapwimg",
    src: MapWoodland,
    alt: "Woodlanders region",
    width: 488,
    height: 364,
    title: "Woodlanders",
    body: "Guardians of the canopy and nature's stealthy stewards. Masters of the living forest and the quiet path, the Woodlanders keep the Heartgrove Trees standing and push back the Darkening.",
  },
  {
    id: "demons",
    className: "mapdimg",
    src: MapDemons,
    alt: "Demons region",
    width: 519,
    height: 270,
    title: "Demons",
    body: "The corrupted ones. Former Mystics who fell to power, the Demons now spread the Darkening across the Lucid Realm from their volcanic lands.",
  },
  {
    id: "candymen",
    className: "mapcimg",
    src: MapCandyLand,
    alt: "Candymen region",
    width: 651,
    height: 329,
    title: "Candymen",
    body: "Sweet on the surface, lethal underneath. Strategists powered by the Sugar Stone, the Candymen trade with every faction from their lantern-lit Sweetlands.",
  },
];

const alphaCache = new WeakMap();

function opaqueAt(img, clientX, clientY) {
  const rect = img.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return false;
  if (!img.complete || !img.naturalWidth) return false;

  let canvas = alphaCache.get(img);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0);
    alphaCache.set(img, canvas);
  }

  const px = Math.min(canvas.width - 1, Math.floor((x / rect.width) * canvas.width));
  const py = Math.min(canvas.height - 1, Math.floor((y / rect.height) * canvas.height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  return ctx.getImageData(px, py, 1, 1).data[3] > 24;
}

const Map = () => {
  AOS.init();

  const [activeId, setActiveId] = useState(null);
  const imgRefs = useRef({});
  const closeRef = useRef(null);
  const active = REGIONS.find((region) => region.id === activeId) || null;
  const videoId = LUCID_PORTAL_VIDEO_ID.trim();

  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setActiveId(null);
    };
    document.addEventListener("keydown", onKey);
    if (closeRef.current) closeRef.current.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [active]);

  const openFromPoint = (event) => {
    for (let index = REGIONS.length - 1; index >= 0; index -= 1) {
      const region = REGIONS[index];
      const img = imgRefs.current[region.id];
      if (img && opaqueAt(img, event.clientX, event.clientY)) {
        setActiveId(region.id);
        return;
      }
    }
  };

  return (
    <div id="map">
      <div className="welcome-box" data-aos="fade-up">
        <div className="about-title">
          <h2> MAP </h2>
          <br />
          <p className="subheading">Click on a region</p>
        </div>
      </div>
      <div className="parentmap" onClick={openFromPoint}>
        <img
          src={Mapbg}
          alt=""
          className="mapbg"
          width={1506}
          height={962}
          loading="lazy"
          decoding="async"
        />
        {REGIONS.map((region) => (
          <button
            key={region.id}
            type="button"
            className={`map-hotspot ${region.className}`}
            aria-label={region.title}
            onClick={(event) => {
              if (event.detail === 0) {
                event.stopPropagation();
                setActiveId(region.id);
              }
            }}
          >
            <img
              ref={(node) => {
                imgRefs.current[region.id] = node;
              }}
              src={region.src}
              alt=""
              width={region.width}
              height={region.height}
              loading="lazy"
              decoding="async"
            />
          </button>
        ))}
      </div>
      {videoId && (
        <section className="portal-video-section" aria-label="Path to the Lucid Realm Portal">
          <h3>Path to the Lucid Realm Portal</h3>
          <div className="portal-video">
            <iframe
              title="Path to the Lucid Realm Portal"
              src={`https://www.youtube-nocookie.com/embed/${videoId}`}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </section>
      )}
      {active && (
        <div className="popup-overlay" onClick={() => setActiveId(null)}>
          <div
            className="popup-content"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`popup-${active.id}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal">
              <button
                ref={closeRef}
                className="close"
                type="button"
                aria-label="Close"
                onClick={() => setActiveId(null)}
              >
                ×
              </button>
              <div className="header" id={`popup-${active.id}`}>
                {active.title}
              </div>
              <div className="content">{active.body}</div>
              <div className="actions">
                <button className="discord-btn" type="button" onClick={() => setActiveId(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Map;
