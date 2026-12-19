import { Link } from "react-router-dom";
import "./css/NotFound.css";

const NotFound = () => {
  return (
    <>
      <div className="four-oh-four-wrapper">
        <div className="four-oh-four">404</div>
        <div className="four-oh-four-text">Page not found!</div>
        <Link style={{ textDecoration: "none" }} to="/home">
          Return to home page
        </Link>
      </div>
    </>
  );
};

export default NotFound;
