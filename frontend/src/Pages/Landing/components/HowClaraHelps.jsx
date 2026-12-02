
import { Link } from "react-router-dom";
import {
  MessageCircle,
  Brain,
  Heart,
  ShieldCheck,
  Bell,
  CalendarDays,
  Activity,
  ArrowRight,
} from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Talk Naturally",
    description: "Speak or type — just like talking to a friend.",
    icon: MessageCircle,
  },
  {
    number: "02",
    title: "AI Understands",
    description:
      "Detects emotions, remembers context, and responds with care.",
    icon: Brain,
  },
  {
    number: "03",
    title: "Personalized Support",
    description:
      "Provides meaningful responses and gentle guidance.",
    icon: Heart,
  },
];

const benefits = [
  { icon: Heart, text: "Monitor emotional well-being" },
  { icon: CalendarDays, text: "View conversation history" },
  { icon: Bell, text: "Get alerts for unusual behavior" },
  { icon: Activity, text: "Track daily activity and routines" },
];

export default function HowClaraHelps() {
  return (
    <section className="how-section" id="how-it-works">
      <div className="how-layout">
        <div className="how-process">
          <span className="eyebrow">HOW CLARA WORKS</span>

          <h2>Simple Steps, Real Impact</h2>

          <p className="how-intro">
            CLARA seamlessly fits into daily life, providing
            continuous support and companionship.
          </p>

          <div className="steps">
            {steps.map((step) => {
              const Icon = step.icon;

              return (
                <article className="step-card" key={step.number}>
                  <div className="step-icon">
                    <Icon size={26} />
                  </div>

                  <span className="step-number">
                    {step.number}
                  </span>

                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </article>
              );
            })}
          </div>
        </div>

        <div className="memory-visual">
          <div className="memory-photo">
            <div className="memory-photo-person">
              👴🏻
            </div>
            <div className="memory-photo-caption">
              Familiar Faces,<br />
              Cherished Memories
              <Heart size={19} />
            </div>
          </div>

          <div className="memory-mini-card">
            <span><Heart size={20} fill="currentColor" /></span>
            <div>
              <b>Memories</b>
              <small>Your loved ones</small>
            </div>
          </div>
        </div>

        <div className="caregiver-panel" id="caregivers">
          <span className="eyebrow">FOR CAREGIVERS</span>

          <h2>Stay Connected, Stay Informed</h2>

          <p>
            Gain valuable insights and have peace of mind,
            knowing your loved one is supported.
          </p>

          <div className="caregiver-benefits">
            {benefits.map((benefit) => {
              const Icon = benefit.icon;

              return (
                <div className="caregiver-benefit" key={benefit.text}>
                  <span><Icon size={17} /></span>
                  <p>{benefit.text}</p>
                </div>
              );
            })}
          </div>

          <Link to="/login" className="caregiver-link">
            Learn More <ArrowRight size={15} />
          </Link>

          <div className="caregiver-decoration">
            <ShieldCheck size={75} />
          </div>
        </div>
      </div>
    </section>
  );
}
