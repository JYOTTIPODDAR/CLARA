import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Heart,
  Menu,
  X,
  Sun,
  Moon,
  ArrowRight,
} from "lucide-react";

const navigation = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "For Caregivers", href: "#caregivers" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

export default function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const toggleTheme = () => {
    setDarkMode((previous) => {
      const next = !previous;
      document.querySelector(".landing")?.classList.toggle(
        "landing-dark",
        next
      );
      return next;
    });
  };

  return (
    <header className="landing-navbar">
      <Link to="/" className="landing-logo">
        <span className="landing-logo-icon">
          <Heart size={25} strokeWidth={2.5} />
        </span>
        <span className="landing-logo-text">
          <strong>CLARA</strong>
          <small>AI Companion for Dementia Care</small>
        </span>
      </Link>

      <nav className={`landing-nav-links ${menuOpen ? "open" : ""}`}>
        {navigation.map((item) => (
          <a
            href={item.href}
            key={item.label}
            onClick={() => setMenuOpen(false)}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="landing-nav-actions">
        <button
          type="button"
          className="landing-theme-button"
          onClick={toggleTheme}
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        >
          {darkMode ? <Moon size={20} /> : <Sun size={20} />}
        </button>

        <Link to="/login" className="landing-signin">
          Sign In
        </Link>

        <Link to="/signup" className="landing-get-started">
          Get Started <ArrowRight size={16} />
        </Link>
      </div>

      <button
        type="button"
        className="landing-mobile-menu"
        onClick={() => setMenuOpen((previous) => !previous)}
        aria-label="Toggle navigation"
        aria-expanded={menuOpen}
      >
        {menuOpen ? <X size={23} /> : <Menu size={23} />}
      </button>
    </header>
  );
}