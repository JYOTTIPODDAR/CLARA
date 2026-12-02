
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Heart,
  ShieldCheck,
  MessageCircle,
  Brain,
  Volume2,
  Mic,
} from "lucide-react";

export default function HeroSection() {
  return (
    <section className="hero" id="home">
      <div className="hero-container">
        {/* Left: Hero Content */}
        <div className="hero-copy">
          <span className="hero-badge">
            More than AI
            <Heart size={13} fill="currentColor" />
            <b>A Companion</b>
          </span>

          <h1>
            <span className="hero-brand">CLARA</span>
            <br />
            Always Here,
            <br />
            Just Like <span>Family</span>
          </h1>

          <p className="hero-description">
            An empathetic AI companion designed for people living
            with dementia — to listen, converse, remember, and
            bring comfort every day.
          </p>

          <div className="hero-buttons">
            <Link to="/signup" className="btn btn-primary">
              Get Started <ArrowRight size={17} />
            </Link>

            <a href="#how-it-works" className="btn btn-outline">
              <span className="play-icon">▶</span>
              How It Works
            </a>
          </div>

          {/* Trust Indicators */}
          <div className="hero-trust-list">
            <div className="hero-trust-item">
              <span>
                <MessageCircle size={19} />
              </span>
              <small>
                Empathetic
                <br />
                Conversations
              </small>
            </div>

            <div className="hero-trust-item">
              <span>
                <Brain size={19} />
              </span>
              <small>
                Remembers
                <br />
                What Matters
              </small>
            </div>

            <div className="hero-trust-item">
              <span>
                <Heart size={19} />
              </span>
              <small>
                Emotion-Aware
                <br />
                Responses
              </small>
            </div>

            <div className="hero-trust-item">
              <span>
                <ShieldCheck size={19} />
              </span>
              <small>
                Trusted by
                <br />
                Caregivers
              </small>
            </div>
          </div>
        </div>

        {/* Right: Hero Visual */}
        <div className="hero-art">
          <div className="hero-scene">
            <div className="hero-scene-background">
              <div className="scene-window" />
              <div className="scene-lamp" />
              <div className="scene-sofa" />

              <div className="elderly-person">
                <span aria-hidden="true">👵🏻</span>
              </div>
            </div>

            {/* CLARA Robot */}
            <div className="hero-robot" aria-label="CLARA AI companion">
              <div className="robot-ear robot-ear-left" />
              <div className="robot-ear robot-ear-right" />

              <div className="robot-face">
                <div className="robot-eyes">
                  <span />
                  <span />
                </div>
                <div className="robot-smile" />
              </div>

              <div className="robot-body">
                <Heart size={29} fill="currentColor" />
                <small>CLARA</small>
              </div>
            </div>

            {/* Conversation Card 1 */}
            <div className="hero-message hero-message-one">
              <span className="message-icon">
                <Volume2 size={19} />
              </span>

              <div>
                <b>Good morning!</b>
                <small>How are you feeling today?</small>
              </div>
            </div>

            {/* Conversation Card 2 */}
            <div className="hero-message hero-message-two">
              <span className="message-icon pink">
                <Heart size={18} />
              </span>

              <div>
                <b>I'm here with you.</b>
                <small>Let's talk about your memories.</small>
              </div>
            </div>

            {/* Decorative Text */}
            <div className="hero-handwriting">
              Gentle Conversations
              <br />
              Brighter Days
              <Heart size={17} />
            </div>

            {/* Voice Indicator */}
            <div className="hero-mic-bubble">
              <Mic size={19} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
