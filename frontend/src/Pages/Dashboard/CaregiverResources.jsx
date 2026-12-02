import "./CaregiverResources.css";
import { useMemo, useState } from "react";

const resources = [
  {
    id: 1,
    category: "Communication",
    icon: "💬",
    title: "Communicating with Your Loved One",
    description: "Build trust through calm, respectful and simple communication.",
    tips: [
      "Use short and simple sentences.",
      "Speak slowly and maintain a gentle tone.",
      "Make eye contact and allow enough time for a response.",
      "Avoid arguing or correcting every mistake.",
      "Use familiar names and words whenever possible.",
    ],
  },
  {
    id: 2,
    category: "Daily Care",
    icon: "🌷",
    title: "Creating a Comfortable Daily Routine",
    description: "A predictable routine can help reduce confusion and stress.",
    tips: [
      "Keep regular times for meals and sleeping.",
      "Plan simple activities throughout the day.",
      "Break complex tasks into smaller steps.",
      "Use calendars and visual reminders.",
      "Keep frequently used items in familiar places.",
    ],
  },
  {
    id: 3,
    category: "Emotional Support",
    icon: "💗",
    title: "Supporting Emotional Well-being",
    description: "Help your loved one feel safe, respected and understood.",
    tips: [
      "Acknowledge their feelings instead of dismissing them.",
      "Offer reassurance when they feel confused.",
      "Encourage familiar music, hobbies and activities.",
      "Spend quality time without creating pressure.",
      "Look for possible triggers when their mood changes.",
    ],
  },
  {
    id: 4,
    category: "Safety",
    icon: "🏡",
    title: "Making Home a Safer Place",
    description: "Create a familiar environment with fewer everyday hazards.",
    tips: [
      "Keep walkways clear and remove loose rugs.",
      "Ensure rooms and stairways have good lighting.",
      "Store medicines and cleaning products securely.",
      "Keep emergency contact information accessible.",
      "Consider appropriate supervision for activities that may be unsafe.",
    ],
  },
  {
    id: 5,
    category: "Daily Care",
    icon: "🍎",
    title: "Nutrition, Hydration and Sleep",
    description: "Support everyday comfort with consistent healthy routines.",
    tips: [
      "Offer regular meals and familiar foods.",
      "Make drinking water easily accessible.",
      "Maintain a consistent sleep schedule.",
      "Create a calm environment before bedtime.",
      "Discuss persistent changes in eating, drinking or sleep with a healthcare professional.",
    ],
  },
  {
    id: 6,
    category: "Emotional Support",
    icon: "🌼",
    title: "Handling Confusion and Anxiety",
    description: "Respond gently when your loved one becomes distressed or confused.",
    tips: [
      "Stay calm and avoid showing frustration.",
      "Reduce unnecessary noise and distractions.",
      "Offer comfort and gentle reassurance.",
      "Redirect attention to a familiar activity when appropriate.",
      "If distress is sudden, severe or unusual, seek medical advice.",
    ],
  },
  {
    id: 7,
    category: "Safety",
    icon: "🆘",
    title: "When to Seek Immediate Help",
    description: "Recognize situations that need urgent professional attention.",
    tips: [
      "Seek emergency help for difficulty breathing, chest pain, serious injury or unresponsiveness.",
      "Sudden confusion or a major change in behavior needs prompt medical assessment.",
      "Do not ignore sudden weakness, facial drooping or difficulty speaking.",
      "Keep medication and medical information ready for emergencies.",
      "Contact local emergency services when immediate danger is present.",
    ],
  },
  {
    id: 8,
    category: "Caregiver Wellness",
    icon: "🧘",
    title: "Taking Care of Yourself",
    description: "Your well-being matters too. Caregiving should not mean ignoring yourself.",
    tips: [
      "Take short breaks whenever possible.",
      "Maintain your own sleep, meals and health appointments.",
      "Ask family members or trusted people for support.",
      "Share caregiving responsibilities when possible.",
      "Consider joining a caregiver support group.",
    ],
  },
];

const categories = [
  "All",
  "Communication",
  "Daily Care",
  "Emotional Support",
  "Safety",
  "Caregiver Wellness",
];

export default function CaregiverResources() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  const filteredResources = useMemo(() => {
    const query = search.trim().toLowerCase();

    return resources.filter((resource) => {
      const matchesCategory =
        activeCategory === "All" ||
        resource.category === activeCategory;

      const matchesSearch =
        !query ||
        resource.title.toLowerCase().includes(query) ||
        resource.description.toLowerCase().includes(query) ||
        resource.category.toLowerCase().includes(query) ||
        resource.tips.some((tip) => tip.toLowerCase().includes(query));

      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search]);

  const toggleResource = (id) => {
    setExpandedId((current) => (current === id ? null : id));
  };

  return (
    <section className="section-page caregiver-resources-page">
      <div className="resources-header">
        <div>
          <span className="resources-eyebrow">CLARA CAREGIVER SUPPORT</span>
          <h1>Caregiver Resources</h1>
          <p>
            Helpful guidance, practical tips and everyday support
            for caring for your loved one.
          </p>
        </div>

        <div className="resources-header-icon">💜</div>
      </div>

      <div className="resources-welcome">
        <div className="welcome-icon">🌸</div>
        <div>
          <h2>You are not alone in this journey.</h2>
          <p>
            Small moments of patience, kindness and understanding
            can make a meaningful difference.
          </p>
        </div>
      </div>

      <div className="resources-overview">
        <div className="overview-card">
          <span className="overview-icon">📚</span>
          <div>
            <strong>{resources.length}</strong>
            <span>Helpful Guides</span>
          </div>
        </div>

        <div className="overview-card">
          <span className="overview-icon">🌿</span>
          <div>
            <strong>{categories.length - 1}</strong>
            <span>Care Categories</span>
          </div>
        </div>

        <div className="overview-card">
          <span className="overview-icon">💗</span>
          <div>
            <strong>One Step</strong>
            <span>At a Time</span>
          </div>
        </div>
      </div>

      <div className="resources-section-heading">
        <div>
          <h2>Explore Care Guides</h2>
          <p>Find practical guidance for everyday caregiving.</p>
        </div>
      </div>

      <div className="resources-search">
        <span>⌕</span>
        <input
          type="text"
          placeholder="Search care guides, topics or tips..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </div>

      <div className="resources-filters">
        {categories.map((category) => (
          <button
            type="button"
            key={category}
            className={
              activeCategory === category ? "active" : ""
            }
            onClick={() => {
              setActiveCategory(category);
              setExpandedId(null);
            }}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="resources-results">
        <span>
          Showing <strong>{filteredResources.length}</strong> guides
        </span>
      </div>

      <div className="resources-grid">
        {filteredResources.map((resource) => {
          const isExpanded = expandedId === resource.id;

          return (
            <article
              className={`resource-card ${isExpanded ? "expanded" : ""}`}
              key={resource.id}
            >
              <div className="resource-card-top">
                <div className="resource-icon">
                  {resource.icon}
                </div>
                <span className="resource-category">
                  {resource.category}
                </span>
              </div>

              <h3>{resource.title}</h3>
              <p>{resource.description}</p>

              {isExpanded && (
                <div className="resource-tips">
                  <h4>Helpful Tips</h4>
                  <ul>
                    {resource.tips.map((tip, index) => (
                      <li key={index}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                className="resource-toggle"
                onClick={() => toggleResource(resource.id)}
                aria-expanded={isExpanded}
              >
                {isExpanded ? "Show Less" : "Read Guidance"}
                <span>{isExpanded ? "↑" : "→"}</span>
              </button>
            </article>
          );
        })}
      </div>

      {filteredResources.length === 0 && (
        <div className="resources-empty">
          <span>🔎</span>
          <h3>No guides found</h3>
          <p>Try another search term or select a different category.</p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setActiveCategory("All");
            }}
          >
            Clear Filters
          </button>
        </div>
      )}

      <div className="resources-footer-note">
        <span>💜</span>
        <p>
          These guides provide general caregiving information and are
          not a substitute for professional medical advice. For
          individual care decisions, consult a qualified healthcare
          professional.
        </p>
      </div>
    </section>
  );
}
