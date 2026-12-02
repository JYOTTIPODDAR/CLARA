
import LandingNavbar from "./components/LandingNavbar";
import Footer from "../../components/Footer";

import HeroSection from "./components/HeroSection";
import FeatureHighlights from "./components/FeatureHighlights";
import HowClaraHelps from "./components/HowClaraHelps";
import AboutClara from "./components/AboutClara";

import "./LandingPage.css";

export default function LandingPage() {
  return (
    <div className="landing">
      {/* Landing Page Navigation */}
      <LandingNavbar />

      {/* Main Landing Page Sections */}
      <main>
        <HeroSection />

        <FeatureHighlights />

        <HowClaraHelps />

        <AboutClara />
      </main>

      {/* Shared Footer */}
      <Footer />
    </div>
  );
}
