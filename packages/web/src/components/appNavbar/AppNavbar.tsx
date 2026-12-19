import "./AppNavbar.css";
import { Link, NavLink, useLocation } from "react-router-dom";
import ProfileInfo from "./profileInfo/ProfileInfo";
import { CSSProperties, useEffect, useState } from "react";

const AppNavbar = () => {
  const [activeLink, setActiveLink] = useState("");
  const [activeLinkX, setActiveLinkX] = useState(0);
  const [activeLinkY, setActiveLinkY] = useState(0);
  const [activeLinkWidth, setActiveLinkWidth] = useState(0);
  const [showFloatingIndicator, setShowFloatingIndicator] = useState(false);
  const [isPositioning, setIsPositioning] = useState(false);

  const { pathname } = useLocation();

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (pathname === "/home" || pathname.startsWith("/home/")) {
      setActiveLink("home");
    } else if (pathname === "/browse" || pathname.startsWith("/browse/")) {
      setActiveLink("browse");
    } else if (pathname === "/search" || pathname.startsWith("/search/")) {
      setActiveLink("search");
    } else if (pathname === "/post" || pathname.startsWith("/post/")) {
      setActiveLink("post");
    } else if (pathname === "/ask" || pathname.startsWith("/ask/")) {
      setActiveLink("ask");
    } else {
      setActiveLink("");
    }
  }, [pathname]);

  const updateCoords = () => {
    if (activeLink == "") {
      setShowFloatingIndicator(false);
      return;
    }

    const curLink: HTMLElement | null = document.querySelector<HTMLElement>(
      `#nav-link-${activeLink}`,
    );
    const rect: DOMRect | undefined = curLink?.getBoundingClientRect();

    if (rect === undefined) {
      setShowFloatingIndicator(false);
      return;
    }

    const yOffset: number = rect.bottom + 2;
    const xOffset: number = rect.left;
    const width: number = rect.right - rect.left;

    setActiveLinkX(xOffset);
    setActiveLinkY(yOffset);
    setActiveLinkWidth(width);

    if (!showFloatingIndicator) {
      setIsPositioning(true);
    }
  };

  /* eslint-disable react-hooks/exhaustive-deps */
  useEffect(() => {
    updateCoords();
  }, [activeLink]);

  useEffect(() => {
    window.addEventListener("resize", updateCoords);

    return () => {
      window.removeEventListener("resize", updateCoords);
    };
  }, []);

  useEffect(() => {
    if (!isPositioning || !activeLink) {
      return;
    }

    let secondFrame: number | undefined;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        setIsPositioning(false);
        setShowFloatingIndicator(true);
      });
    });

    return () => {
      cancelAnimationFrame(firstFrame);

      if (secondFrame !== undefined) {
        cancelAnimationFrame(secondFrame);
      }
    };
  }, [isPositioning, activeLink]);

  const computeFloatingStyles = (): CSSProperties => {
    return {
      opacity: showFloatingIndicator ? 100 : 0,
      top: activeLinkY,
      left: activeLinkX,
      width: activeLinkWidth,
      transform: showFloatingIndicator ? "scaleX(1)" : "scaleX(0)",
      transition: isPositioning ? "none" : undefined,
    };
  };

  return (
    <>
      <div className="navbar-container">
        <div className="navbar-wrapper">
          <div className="app-title-wrapper">
            <Link className="app-title" to="/">
              cookbook
            </Link>
          </div>

          <div className="app-pages-wrapper">
            {/* have a series of Navlinks in here */}
            <NavLink to="/home" id="nav-link-home" className="nav-link">
              Home
            </NavLink>
            <NavLink to="/browse" id="nav-link-browse" className="nav-link">
              Browse
            </NavLink>
            <NavLink to="/search" id="nav-link-search" className="nav-link">
              Search
            </NavLink>
            <NavLink to="/post" id="nav-link-post" className="nav-link">
              Post
            </NavLink>
            <NavLink to="/ask" id="nav-link-ask" className="nav-link">
              Ask
            </NavLink>
          </div>
          <div className="profile-box-wrapper">
            <ProfileInfo />
          </div>
        </div>
        <div className={`floating-link-indicator`} style={computeFloatingStyles()}></div>
      </div>
    </>
  );
};

export default AppNavbar;
