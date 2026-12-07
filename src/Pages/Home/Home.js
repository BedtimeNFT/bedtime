import React from "react";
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
