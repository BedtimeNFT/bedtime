import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./Pages/Home/Home";
import Music from "./Pages/Music/Music";
import SignUp from "./Pages/Account/SignUp";
import SignIn from "./Pages/Account/SignIn";
import Account from "./Pages/Account/Account";
import ForgotPassword from "./Pages/Account/ForgotPassword";
import ResetPassword from "./Pages/Account/ResetPassword";
import "aos/dist/aos.css";
//import SocialPanel from './components/SocialPanel/SocialPanel';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/music" element={<Music />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/account" element={<Account />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
