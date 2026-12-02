
import {
  MessageCircle,
  Brain,
  Image,
  Mic,
  ArrowUpRight,
} from "lucide-react";

const features = [
  {
    title: "Natural Conversations",
    description:
      "Engage in warm, human-like conversations anytime.",
    icon: MessageCircle,
    color: "purple",
  },
  {
    title: "Emotion Detection",
    description:
      "Understands emotional cues like happiness, confusion, or distress.",
    icon: Brain,
    color: "pink",
  },
  {
    title: "Memory Assistance",
    description:
      "Remembers important people, events, routines, and personal preferences.",
    icon: Image,
    color: "blue",
  },
  {
    title: "Voice Companion",
    description:
      "Simple, natural voice interaction for easy communication.",
    icon: Mic,
    color: "green",
  },
];

export default function FeatureHighlights() {
  return (
    <section className="features-section" id="features">
      <div className="section-heading">
        <span className="eyebrow">
          A COMPANION THAT UNDERSTANDS
        </span>

        <h2>Intelligent Features for Meaningful Care</h2>

        <p>
          CLARA combines AI with human-like compassion to support
          individuals with dementia and their caregivers.
        </p>
      </div>

      <div className="feature-grid">
        {features.map((feature) => {
          const Icon = feature.icon;

          return (
            <article
              className={`feature-card ${feature.color}`}
              key={feature.title}
            >
              <div className="feature-icon">
                <Icon size={27} strokeWidth={2.2} />
              </div>

              <div className="feature-content">
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>

              <span className="feature-arrow">
                <ArrowUpRight size={17} />
              </span>
            </article>
          );
        })}
      </div>
    </section>
  );
}
