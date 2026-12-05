import React, {useState} from "react";
import "./Hero.css";

// Images
import BannerCloudBg from "../../assets/bannerclouds.webp";
import BannerGif1 from "../../assets/bannergif1.webp";
import BedtimeGif from "../../assets/Bedtime-Title.webp";
import LogoBoy from "../../assets/Logo_Boy.webp";
import MusicLogo from "../../assets/music.webp";
import BackgroundMusic from "../../assets/track.mp3";

const Hero = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = React.createRef();

  const toggleMusic = () => {
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };
  return (
    <div className="banner" id="home">
      <div className="bannercenter">
      <img src={LogoBoy} alt="Logo Boy" className="logonav" width={400} height={400} loading="eager" decoding="async" />
        <button className="musicbtn" onClick={toggleMusic}>
          <img width="50" height="50" src={MusicLogo} alt="Music Logo" loading="eager" decoding="async" />
        </button>

        <audio ref={audioRef} src={BackgroundMusic} loop />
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
