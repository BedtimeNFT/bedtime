import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import Header from "../../components/Header/Header";
import Hero from "../../components/Hero/Hero";
import News from "../../components/News/News";
import Merch from "../../components/Merch/Merch";
import Video from "../../components/Video/Video";
import Story from "../../components/Story/Story";
import Map from "../../components/Map/Map";
import Properties from "../../components/Properties/Properties";
import Holders from "../../components/Holders/Holders";
import Creations from "../../components/Creations/Creations";
import Team from "../../components/Team/Team";
import Faqs from "../../components/Faqs/Faqs";
import Footer from "../../components/Footer/Footer";
import "./home.css";
import ImageSlider from "../../components/ImageSlider/ImageSlider";
//import SocialPanel from "../../components/SocialPanel/SocialPanel"; 

const Home = () => {
  const { hash } = useLocation();

  // Arriving from another route (e.g. /music -> /#story): the browser looks for
  // the anchor before React has rendered it, so scroll to it once it exists.
  useEffect(() => {
    if (!hash) return undefined;
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0;
    let timer = null;
    const scrollToTarget = () => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView();
      } else if (tries < 20) {
        tries += 1;
        timer = setTimeout(scrollToTarget, 100);
      }
    };
    timer = setTimeout(scrollToTarget, 0);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [hash]);

  return (
    <div>
      <Header />
      <Hero />
      <News />
      <Merch />
      <Video />
      <Story />
      <Map />
      <ImageSlider />
      <Properties />
      <Holders />
      <Creations />
      <Team />
      <Faqs />
      <Footer />
    </div>
  );
};

export default Home;
