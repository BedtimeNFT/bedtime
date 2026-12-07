import React, { useState } from "react";
import "./Faqs.css";
import { FaAngleDown, FaAngleUp } from "react-icons/fa";

const faqData = [
  {
    question: " Why is Bedtime’s Twitter dated from 2008? ",
    answer:
      "Bedtime’s team loved the idea of having a one word username that is easily recognizable and eye-catching. They came across @Bedtime which was created in 2008 and decided to use it as Bedtime’s main Twitter account. They did not end up transferring the username to a new account as they did not see it as a big deal. ",
  },
  {
    question: " What Blockchain are the Bedtime Creations on? ",
    answer:
      "Bedtime Creations are minted on the Ethereum blockchain through a custom ERC-721 smart contract. ",
  },
  {
    question: " How can I get a Bedtime Creations OG NFT? ",
    answer:
      " They are available from the secondary market on MagicEden.io or OpenSea.io and other secondary market NFT platforms. ",
  },
  {
    question: " How can I get a Bedtime Creations Companion? ",
    answer: "Bedtime Creations Companions, 1,000 total, are minted out.",
    href: "https://opensea.io/collection/bedtime-creations-companions",
    linkLabel: "Minted out — find Companions on OpenSea",
  },
  {
    question: " How many NFTs are in the live collection? ",
    answer:
      "The live Bedtime Creations collection is 3,001 NFTs. Some were burned.",
  },
  // Add more FAQ entries as needed
];

const Faqs = () => {
  const [activeIndex, setActiveIndex] = useState(null);

  const toggleAccordion = (index) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <div className="storybg" id="faq">
      <h2
        data-aos="fade-up"
        data-aos-duration="1000"
        className="aos-init aos-animate"
      >
        FAQ's
      </h2>
      <div className="accordionbg">
        {faqData.map((faq, index) => (
          <div className="faq-item" key={index}>
            <div
              className={`faq-question ${
                activeIndex === index ? "active" : ""
              }`}
              onClick={() => toggleAccordion(index)}
            >
              <h3>{faq.question}</h3>
              <div className="AccordionIcon">
                {activeIndex === index ? <FaAngleUp /> : <FaAngleDown />}
              </div>
            </div>
            {activeIndex === index && (
              <div className="faq-answer">
                <p>{faq.answer}</p>
                {faq.href && (
                  <a className="btn" href={faq.href} target="_blank" rel="noreferrer">
                    {faq.linkLabel}
                  </a>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Faqs;
