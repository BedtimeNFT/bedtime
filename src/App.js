import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./Pages/Home/Home";
import Music from "./Pages/Music/Music";
import "aos/dist/aos.css";
import { Analytics } from "@vercel/analytics/react";
//import SocialPanel from './components/SocialPanel/SocialPanel';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/music" element={<Music />} />
      </Routes>
      <Analytics />
    </BrowserRouter>
  );
}

export default App;
