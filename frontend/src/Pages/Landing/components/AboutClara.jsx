
import { Link } from "react-router-dom";
import {
  MessageCircle,
  Users,
  Heart,
  Clock,
  ArrowRight,
} from "lucide-react";

const statistics = [
  {
    value: "24/7",
    label: "Companion availability",
    icon: MessageCircle,
    color: "blue",
  },
  {
    value: "AI",
    label: "Personalized conversations",
    icon: Users,
    color: "purple",
  },
  {
    value: "Care",
    label: "Emotion-aware interaction",
    icon: Heart,
    color: "pink",
  },
  {
    value: "Daily",
    label: "Routine and memory support",
    icon: Clock,
    color: "orange",
  },
];

const testimonials = [
  {
    name: "Priya S.",
    role: "Illustrative caregiver story",
    quote:
      "A companion that can help my mother feel heard and supported throughout the day.",
    avatar: "👩🏻",
  },
  {
    name: "Ramesh K.",
    role: "Illustrative patient story",
    quote:
      "I enjoy having friendly conversations and revisiting memories that matter to me.",
    avatar: "👴🏻",
  },
  {
    name: "Anita M.",
    role: "Illustrative caregiver story",
    quote:
      "Having a clearer view of daily routines can help families stay connected.",
    avatar: "👩🏽",
  },
];

export default function AboutClara() {
  return (
    <>
      <section className="impact-section" id="about">
        <div className="impact-intro">
          <h3>Designed for Families and Caregivers</h3>
          <p>
            Thoughtful AI support for everyday dementia care.
          </p>
        </div>

        <div className="impact-grid">
          {statistics.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                className={`impact-card ${stat.color}`}
                key={stat.value}
              >
                <span className="impact-icon">
                  <Icon size={25} />
                </span>

                <div>
                  <h3>{stat.value}</h3>
                  <p>{stat.label}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="testimonial-section">
        <div className="section-heading">
          <span className="eyebrow">
            A COMPANION BUILT AROUND PEOPLE
          </span>

          <h2>Care That Feels More Human</h2>

          <p>
            Designed to make everyday conversations and
            caregiver support feel more personal.
          </p>
        </div>

        <div className="testimonial-grid">
          {testimonials.map((person) => (
            <article
              className="testimonial-card"
              key={person.name}
            >
              <div className="testimonial-avatar" aria-hidden="true">
                {person.avatar}
              </div>

              <div>
                <p className="testimonial-quote">
                  "{person.quote}"
                </p>

                <h4>{person.name}</h4>
                <small>{person.role}</small>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="final-cta">
        <div className="cta-decoration cta-left">✿</div>

        <div className="cta-content">
          <span className="cta-label">
            A KINDER TOMORROW TOGETHER
          </span>

          <h2>Start Your Journey with CLARA</h2>

          <p>
            Bring compassion, intelligence, and peace of mind
            into your loved one's life.
          </p>

          <div className="cta-buttons">
            <Link to="/signup" className="btn cta-primary">
              Get Started <ArrowRight size={17} />
            </Link>

            <Link to="/login" className="btn cta-outline">
              Sign In
            </Link>
          </div>
        </div>

        <div className="cta-decoration cta-right">
          <Heart size={48} />
        </div>
      </section>
    </>
  );
}
