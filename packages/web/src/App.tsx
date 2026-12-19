import "./App.css";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import MainLayout from "./components/mainLayout/MainLayout";
import Home from "./components/mainPages/Home";
import Browse from "./components/mainPages/Browse";
import Search from "./components/mainPages/Search";
import Post from "./components/mainPages/Post";
import Ask from "./components/mainPages/Ask";
import Login from "./components/authentication/login/Login";
import Register from "./components/authentication/register/Register";
import { useState } from "react";
import Toaster from "./components/toaster/Toaster";
import PrivacyPolicy from "./components/mainPages/PrivacyPolicy";
import NotFound from "./components/mainPages/NotFound";

const App = () => {
  const [authenticated] = useState<boolean>(false);

  return (
    <div id="root">
      <Toaster position="bottom-right" />
      <BrowserRouter>
        {authenticated ? <AuthenticatedRoutes /> : <UnauthenticatedRoutes />}
      </BrowserRouter>
    </div>
  );
};

const AuthenticatedRoutes = () => {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="home" element={<Home />} />
        <Route path="browse" element={<Browse />} />
        <Route path="search" element={<Search />} />
        <Route path="post" element={<Post />} />
        <Route path="ask" element={<Ask />} />
        <Route path="privacy-policy" element={<PrivacyPolicy />} />
        <Route path="logout" element={<Navigate to="/" />} />
        <Route path="*" element={<NotFound />} />
        {/* switch the above to 404? */}
      </Route>
    </Routes>
  );
};

const UnauthenticatedRoutes = () => {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="home" element={<Home />} />
        <Route path="browse" element={<Browse />} />
        <Route path="search" element={<Search />} />
        <Route path="post" element={<Post />} />
        <Route path="ask" element={<Ask />} />
        <Route path="privacy-policy" element={<PrivacyPolicy />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
};

export default App;
