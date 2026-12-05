import React from "react";
import { Slide } from "react-slideshow-image";
import "react-slideshow-image/dist/styles.css";
import "./ImageSlider.css";
import { MdArrowBackIos, MdArrowForwardIos } from "react-icons/md";

import Woodlanders_slide from "../../assets/Woodlanders-slide.webp";
import Woodlanders_logo from "../../assets/Woodlanders-logo.webp";
import Candymen_slide from "../../assets/Candymen-slide.webp";
import Candymen_logo from "../../assets/Candymen-Logo.webp";
import Frostmen_slide from "../../assets/Frostmen-slide.webp";
import Frostmen_logo from "../../assets/Frostmen-Logo.webp";
import Demons_slide from "../../assets/Demons-slide.webp";
import Demons_logo from "../../assets/Demon-Logo.webp";
import Mystics_slide from "../../assets/Mystics-slide.webp";
import Mystics_logo from "../../assets/Mystics-Logo.webp";

const slideData = [
  {
    id: 1,
    heading: "Woodlanders",
    logo: Woodlanders_logo,
    image: Woodlanders_slide,
    imageHeight: 561,
  },
  {
    id: 2,
    heading: "Candymen",
    logo: Candymen_logo,
    image: Candymen_slide,
    imageHeight: 556,
  },
  {
    id: 3,
    heading: "Frostlanders",
    logo: Frostmen_logo,
    image: Frostmen_slide,
    imageHeight: 556,
  },
  {
    id: 4,
    heading: "Demons",
    logo: Demons_logo,
    image: Demons_slide,
    imageHeight: 559,
  },
  {
    id: 5,
    heading: "Mystics",
    logo: Mystics_logo,
    image: Mystics_slide,
    imageHeight: 556,
  },
];

const Slider = () => {
  return (
    <div className="storybg section" id="factions">
      <p className="kicker">The Lucid Realm</p>
      <h2>Factions</h2>
      <p className="lede">Woodlanders, Candymen, Demons, Frostlanders, and Mystics.</p>
      <div className="image-slider">
        <Slide
          nextArrow={
            <button>
              <MdArrowForwardIos className="ArrowIcon" />
            </button>
          }
          prevArrow={
            <button>
              <MdArrowBackIos className="ArrowIcon" />
            </button>
          }
        >
          {slideData.map((slide) => (
            <div key={slide.id} className="slides">
              <div className="each-slide-effect slider-image">
                <div className="slide-header">
                  <h2>{slide.heading}</h2>
                  <img src={slide.logo} alt={slide.heading} width={200} height={200} loading="lazy" decoding="async" />
                </div>
                <div className="slide-Image">
                  <img src={slide.image} alt={slide.heading} width={1000} height={slide.imageHeight} loading="lazy" decoding="async" />
                </div>
              </div>
            </div>
          ))}
        </Slide>
      </div>
    </div>
  );
};

export default Slider;
