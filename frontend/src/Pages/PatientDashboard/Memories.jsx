
import { useEffect, useMemo, useState } from "react";
import {
  Images, Plus, Users, MapPin, Heart, Star, Search, Play,
  Pencil, Trash2, Mic, Sparkles, X, Upload, CalendarDays,
  ImagePlus, Volume2, Flower2, Check, ZoomIn,
} from "lucide-react";
import api from "../../services/api";
import "./Memories.css";

const DEFAULT_MEMORIES = [
  {
    image: "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=1000&q=85",
  },
  {
    image: "https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1000&q=85",
  },
  {
    image: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=85",
  },
  {
    image: "https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1000&q=85",
  },
  {
    image: "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=1000&q=85",
  },
  {
    image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=85",
  },
  {
    image: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1000&q=85",
  },
  {
    image: "https://images.unsplash.com/photo-1516627145497-ae6968895b74?auto=format&fit=crop&w=1000&q=85",
  },
];

const FALLBACK_IMAGE = DEFAULT_MEMORIES[0].image;

const CATEGORIES = [
  { label: "All Memories", value: "All", icon: Images },
  { label: "Family", value: "Family", icon: Users },
  { label: "Places", value: "Places", icon: MapPin },
  { label: "Special Moments", value: "Special Moments", icon: Heart },
  { label: "Favorites", value: "Favorites", icon: Star },
];

const EMPTY_FORM = {
  title: "",
  category: "Family",
  date: new Date().toISOString().slice(0, 10),
  description: "",
  image: "",
};

function formatDate(date) {
  if (!date) return "";

  const parsed = new Date(`${date}T12:00:00`);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getPatientId() {
  const value = localStorage.getItem("clara_patient_id");

  if (!value || value === "demo") return null;

  const id = Number(value);

  return Number.isInteger(id) && id > 0 ? id : null;
}

/*
  Backend Memory model fields:
  id, patient_id, category, content, source, importance,
  created_at, updated_at.

  The title, description, date, image and favorite values are
  serialized into the existing content field as JSON.
*/
function mapBackendMemory(item) {
  let saved = {};

  try {
    const parsed = JSON.parse(item.content);

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      saved = parsed;
    } else {
      saved = { description: String(item.content ?? "") };
    }
  } catch {
    // Supports older memories whose content is plain text.
    saved = { description: item.content ?? "" };
  }

  const allowedCategories = ["Family", "Places", "Special Moments"];

  const category = allowedCategories.includes(
    saved.category || item.category
  )
    ? saved.category || item.category
    : "Family";

  return {
    id: item.id,
    title: saved.title || category || "Memory",
    category,
    date: saved.date || item.created_at?.slice(0, 10) || "",
    description: saved.description || item.content || "",
    image: saved.image || FALLBACK_IMAGE,
    favorite:
      typeof saved.favorite === "boolean"
        ? saved.favorite
        : Number(item.importance) >= 5,
  };
}

function makeBackendPayload(memory) {
  return {
    category: memory.category,
    content: JSON.stringify({
      title: memory.title,
      description: memory.description,
      category: memory.category,
      date: memory.date,
      image: memory.image || FALLBACK_IMAGE,
      favorite: Boolean(memory.favorite),
    }),
    source: "patient-dashboard",
    importance: memory.favorite ? 5 : 1,
  };
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select an image file."));
      return;
    }

    const reader = new FileReader();

    reader.onerror = () => {
      reject(new Error("Could not read this image."));
    };

    reader.onload = () => {
      const image = new Image();

      image.onerror = () => {
        reject(new Error("Could not open this image."));
      };

      image.onload = () => {
        const maxSize = 1200;
        const scale = Math.min(
          1,
          maxSize / Math.max(image.width, image.height)
        );

        const canvas = document.createElement("canvas");

        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));

        const context = canvas.getContext("2d");

        if (!context) {
          reject(new Error("Your browser could not process this image."));
          return;
        }

        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };

      image.src = reader.result;
    };

    reader.readAsDataURL(file);
  });
}

export default function Memories() {
  const patientId = getPatientId();

  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [favoriteLoadingId, setFavoriteLoadingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [surpriseId, setSurpriseId] = useState(null);

  async function loadMemories(showLoading = true) {
    if (!patientId) {
      setMemories([]);
      setError("Patient ID not found. Please log in again.");
      setLoading(false);
      return;
    }

    try {
      if (showLoading) setLoading(true);

      setError("");

      const response = await api.get(
        `/patients/${patientId}/memories`
      );

      if (!Array.isArray(response)) {
        throw new Error("The server returned an invalid memories response.");
      }

      setMemories(response.map(mapBackendMemory));
    } catch (err) {
      setError(err.message || "Could not load your memories.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function fetchInitialMemories() {
      if (!patientId) {
        setMemories([]);
        setError("Patient ID not found. Please log in again.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await api.get(
          `/patients/${patientId}/memories`
        );

        if (!Array.isArray(response)) {
          throw new Error("The server returned an invalid memories response.");
        }

        if (!cancelled) {
          setMemories(response.map(mapBackendMemory));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Could not load your memories.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchInitialMemories();

    return () => {
      cancelled = true;
    };
  }, [patientId]);

  useEffect(() => {
    if (!selectedPhoto) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSelectedPhoto(null);
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedPhoto]);

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      document.body.style.overflow = "";
    };
  }, []);

  const filteredMemories = useMemo(() => {
    const query = search.trim().toLowerCase();

    return memories.filter((memory) => {
      const matchesCategory =
        activeCategory === "All" ||
        (activeCategory === "Favorites"
          ? memory.favorite
          : memory.category === activeCategory);

      const searchable =
        `${memory.title} ${memory.description} ${memory.category}`.toLowerCase();

      return matchesCategory && searchable.includes(query);
    });
  }, [memories, activeCategory, search]);

  const favoriteCount = memories.filter(
    (memory) => memory.favorite
  ).length;

  function openAddMemory(category = "Family") {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, category });
    setSelectedFileName("");
    setError("");
    setNotice("");
    setModalOpen(true);
  }

  function openEditMemory(memory) {
    setEditingId(memory.id);

    setForm({
      title: memory.title,
      category: memory.category,
      date: memory.date || "",
      description: memory.description,
      image: memory.image || "",
    });

    setSelectedFileName("");
    setError("");
    setNotice("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;

    setModalOpen(false);
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      date: new Date().toISOString().slice(0, 10),
    });
    setSelectedFileName("");
    setError("");
  }

  async function handleImageChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");

    try {
      const image = await compressImage(file);

      setForm((current) => ({ ...current, image }));
      setSelectedFileName(file.name);
    } catch (err) {
      setError(err.message || "Could not upload the image.");
    }

    event.target.value = "";
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!patientId) {
      setError("Please log in again to save memories.");
      return;
    }

    if (!form.title.trim()) {
      setError("Please enter a title for this memory.");
      return;
    }

    if (!form.description.trim()) {
      setError("Please add a short story or description.");
      return;
    }

    const existing = memories.find(
      (memory) => memory.id === editingId
    );

    const memoryData = {
      title: form.title.trim(),
      category: form.category,
      date: form.date,
      description: form.description.trim(),
      image:
        form.image ||
        existing?.image ||
        FALLBACK_IMAGE,
      favorite: existing?.favorite ?? false,
    };

    const payload = makeBackendPayload(memoryData);

    try {
      setSaving(true);

      if (editingId !== null) {
        await api.put(`/memories/${editingId}`, payload);
      } else {
        await api.post(
          `/patients/${patientId}/memories`,
          payload
        );
      }

      await loadMemories(false);

      setNotice(
        editingId !== null
          ? "Memory updated successfully."
          : "Your new memory has been saved."
      );

      setModalOpen(false);
      setEditingId(null);
      setForm({
        ...EMPTY_FORM,
        date: new Date().toISOString().slice(0, 10),
      });
      setSelectedFileName("");
    } catch (err) {
      setError(err.message || "Could not save this memory.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleFavorite(id) {
    const memory = memories.find((item) => item.id === id);

    if (!memory || favoriteLoadingId !== null) return;

    setError("");
    setNotice("");
    setFavoriteLoadingId(id);

    const updatedMemory = {
      ...memory,
      favorite: !memory.favorite,
    };

    try {
      await api.put(
        `/memories/${id}`,
        makeBackendPayload(updatedMemory)
      );

      setMemories((current) =>
        current.map((item) =>
          item.id === id ? updatedMemory : item
        )
      );

      setNotice(
        updatedMemory.favorite
          ? "Added to favorites."
          : "Removed from favorites."
      );

      if (selectedPhoto?.id === id) {
        setSelectedPhoto(updatedMemory);
      }
    } catch (err) {
      setError(err.message || "Could not update favorite.");
    } finally {
      setFavoriteLoadingId(null);
    }
  }

  async function deleteMemory(id) {
    if (deletingId !== null) return;

    if (!window.confirm("Are you sure you want to delete this memory?")) {
      return;
    }

    setError("");
    setNotice("");
    setDeletingId(id);

    try {
      await api.delete(`/memories/${id}`);

      setMemories((current) =>
        current.filter((memory) => memory.id !== id)
      );

      if (selectedPhoto?.id === id) {
        setSelectedPhoto(null);
      }

      setNotice("Memory deleted.");
    } catch (err) {
      setError(err.message || "Could not delete this memory.");
    } finally {
      setDeletingId(null);
    }
  }

  function listenToMemory(memory) {
    if (!("speechSynthesis" in window)) {
      setNotice("Voice playback is not supported by this browser.");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(
      `${memory.title}. ${memory.description}`
    );

    utterance.lang = "en-IN";
    utterance.rate = 0.88;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();

    const voice =
      voices.find((item) => /en-IN/i.test(item.lang)) ||
      voices.find((item) => /en-GB/i.test(item.lang)) ||
      voices.find((item) => /en-US/i.test(item.lang));

    if (voice) utterance.voice = voice;

    window.speechSynthesis.speak(utterance);

    setNotice(`CLARA is reading: ${memory.title}`);
  }

  function surpriseMe() {
    if (!memories.length) {
      setNotice("Add a memory first to use Surprise Me.");
      return;
    }

    const memory =
      memories[Math.floor(Math.random() * memories.length)];

    setSurpriseId(memory.id);
    setActiveCategory("All");
    setSearch("");
    setNotice(`A special memory for you: ${memory.title}`);

    window.setTimeout(() => {
      document
        .getElementById(`memory-${memory.id}`)
        ?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
    }, 100);
  }

  function askClara() {
    if (!memories.length) {
      setNotice("Add your first memory, then CLARA can read it with you.");
      return;
    }

    listenToMemory(
      memories[Math.floor(Math.random() * memories.length)]
    );
  }

  function addFamilyMember() {
    setEditingId(null);

    setForm({
      ...EMPTY_FORM,
      category: "Family",
      title: "Family member memory",
      description:
        "Write their name, your relationship, and a happy memory together.",
    });

    setSelectedFileName("");
    setError("");
    setNotice("");
    setModalOpen(true);
  }

  return (
    <div className="mem-page">
      <section className="mem-hero">
        <div className="mem-hero-icon">
          <Images size={35} />
        </div>

        <div className="mem-hero-copy">
          <span className="mem-eyebrow">
            <Sparkles size={14} /> YOUR LIFE, YOUR STORIES
          </span>

          <h1>My Memories</h1>
          <h2>Your special people, places and moments.</h2>

          <p>
            Look at your photos, remember happy times, and let CLARA
            share your memories with you.
          </p>
        </div>

        <div className="mem-hero-art" aria-hidden="true">
          <div className="mem-photo-stack mem-stack-one">
            <img src={DEFAULT_MEMORIES[0].image} alt="" />
          </div>

          <div className="mem-photo-stack mem-stack-two">
            <img src={DEFAULT_MEMORIES[5].image} alt="" />
          </div>

          <div className="mem-photo-stack mem-stack-three">
            <img src={DEFAULT_MEMORIES[3].image} alt="" />
          </div>

          <div className="mem-handwritten">
            Every memory<br />has a story
            <Heart size={28} />
          </div>

          <Heart
            className="mem-floating-heart"
            size={23}
            fill="currentColor"
          />
        </div>
      </section>

      <section className="mem-action-grid">
        <button
          className="mem-action-card mem-action-purple"
          onClick={() => openAddMemory()}
        >
          <span className="mem-action-icon">
            <Plus size={30} />
          </span>
          <span>
            <strong>Add Memory</strong>
            <small>Upload a photo and tell a story</small>
          </span>
        </button>

        <button
          className="mem-action-card mem-action-blue"
          onClick={addFamilyMember}
        >
          <span className="mem-action-icon">
            <Users size={27} />
          </span>
          <span>
            <strong>Add Family Member</strong>
            <small>Save names and relationships</small>
          </span>
        </button>

        <button
          className="mem-action-card mem-action-green"
          onClick={askClara}
        >
          <span className="mem-action-icon">
            <Mic size={27} />
          </span>
          <span>
            <strong>Ask CLARA</strong>
            <small>Let CLARA read a memory to you</small>
          </span>
        </button>

        <button
          className="mem-action-card mem-action-yellow"
          onClick={surpriseMe}
        >
          <span className="mem-action-icon">
            <Star size={28} fill="currentColor" />
          </span>
          <span>
            <strong>Surprise Me</strong>
            <small>Show a random memory</small>
          </span>
        </button>
      </section>

      {notice && (
        <div className="mem-notice" role="status">
          <Check size={17} />
          <span>{notice}</span>
          <button
            onClick={() => setNotice("")}
            aria-label="Dismiss message"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {error && !modalOpen && (
        <div className="mem-error" role="alert">
          <span>{error}</span>
          <button
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <section className="mem-toolbar">
        <div
          className="mem-tabs"
          role="tablist"
          aria-label="Memory categories"
        >
          {CATEGORIES.map(({ label, value, icon: Icon }) => (
            <button
              key={value}
              className={`mem-tab ${activeCategory === value ? "active" : ""}`}
              onClick={() => setActiveCategory(value)}
              role="tab"
              aria-selected={activeCategory === value}
            >
              <Icon size={17} />
              {label}

              {value === "Favorites" && (
                <span className="mem-favorite-count">
                  {favoriteCount}
                </span>
              )}
            </button>
          ))}
        </div>

        <label className="mem-search">
          <Search size={19} />

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search memories..."
            aria-label="Search memories"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </label>
      </section>

      <div className="mem-results-line">
        <span>
          <strong>{filteredMemories.length}</strong>{" "}
          {filteredMemories.length === 1 ? "memory" : "memories"}
        </span>

        <span>Every little moment matters 💜</span>
      </div>

      {loading ? (
        <div className="mem-notice" role="status">
          Loading your memories...
        </div>
      ) : filteredMemories.length ? (
        <section className="mem-card-grid">
          {filteredMemories.map((memory) => (
            <article
              className={`mem-card ${surpriseId === memory.id ? "mem-card-highlight" : ""}`}
              id={`memory-${memory.id}`}
              key={memory.id}
            >
              <div className="mem-card-image">
                <button
                  type="button"
                  className="mem-photo-open"
                  onClick={() => setSelectedPhoto(memory)}
                  aria-label={`View full-size photo: ${memory.title}`}
                >
                  <img
                    src={memory.image || FALLBACK_IMAGE}
                    alt={memory.title}
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = FALLBACK_IMAGE;
                    }}
                  />

                  <span className="mem-photo-zoom">
                    <ZoomIn size={15} /> View photo
                  </span>
                </button>

                <span className="mem-category-badge">
                  {memory.category === "Family" ? (
                    <Users size={13} />
                  ) : memory.category === "Places" ? (
                    <MapPin size={13} />
                  ) : (
                    <Heart size={13} />
                  )}
                  {memory.category}
                </span>

                <button
                  className={`mem-heart-button ${memory.favorite ? "is-favorite" : ""}`}
                  onClick={() => toggleFavorite(memory.id)}
                  disabled={favoriteLoadingId === memory.id}
                  aria-label={
                    memory.favorite
                      ? "Remove from favorites"
                      : "Add to favorites"
                  }
                  title={
                    memory.favorite
                      ? "Remove from favorites"
                      : "Add to favorites"
                  }
                >
                  <Heart
                    size={20}
                    fill={memory.favorite ? "currentColor" : "white"}
                  />
                </button>
              </div>

              <div className="mem-card-content">
                <div className="mem-card-title-row">
                  <h3>{memory.title}</h3>
                  <time>{formatDate(memory.date)}</time>
                </div>

                <p className="mem-card-description">
                  {memory.description}
                </p>

                <div className="mem-card-actions">
                  <button
                    className="mem-listen-button"
                    onClick={() => listenToMemory(memory)}
                  >
                    <Play size={15} fill="currentColor" />
                    Listen to this memory
                  </button>

                  <button
                    className="mem-icon-button"
                    onClick={() => openEditMemory(memory)}
                    aria-label={`Edit ${memory.title}`}
                    title="Edit memory"
                  >
                    <Pencil size={17} />
                  </button>

                  <button
                    className="mem-icon-button mem-delete-button"
                    onClick={() => deleteMemory(memory.id)}
                    disabled={deletingId === memory.id}
                    aria-label={`Delete ${memory.title}`}
                    title="Delete memory"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="mem-empty-state">
          <div className="mem-empty-icon">
            <ImagePlus size={35} />
          </div>

          <h2>{memories.length ? "No memories found" : "Your memories start here"}</h2>

          <p>
            {memories.length
              ? "Try another search or category, or add a new memory to your collection."
              : "Add a special person, place or moment to begin your collection."}
          </p>

          <button
            className="mem-primary-button"
            onClick={() => openAddMemory()}
          >
            <Plus size={18} /> Add your first memory
          </button>
        </section>
      )}

      <section className="mem-bottom-note">
        <div className="mem-bottom-note-icon">
          <Heart size={22} fill="currentColor" />
        </div>

        <div>
          <strong>Every memory is a little piece of your story.</strong>
          <p>
            Take your time. You can revisit these special moments whenever you like.
          </p>
        </div>

        <Flower2 className="mem-bottom-flower" size={37} />
      </section>

      {modalOpen && (
        <div
          className="mem-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              closeModal();
            }
          }}
        >
          <section
            className="mem-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mem-modal-title"
          >
            <div className="mem-modal-header">
              <div className="mem-modal-heading-icon">
                {editingId !== null ? (
                  <Pencil size={22} />
                ) : (
                  <ImagePlus size={22} />
                )}
              </div>

              <div>
                <h2 id="mem-modal-title">
                  {editingId !== null ? "Edit Memory" : "Add a New Memory"}
                </h2>
                <p>Save a special person, place or moment.</p>
              </div>

              <button
                className="mem-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close form"
              >
                <X size={21} />
              </button>
            </div>

            <form className="mem-form" onSubmit={handleSave}>
              <label className="mem-upload-area">
                {form.image ? (
                  <img src={form.image} alt="Memory preview" />
                ) : (
                  <div className="mem-upload-placeholder">
                    <Upload size={27} />
                    <strong>Choose a memory photo</strong>
                    <span>Click here to upload an image</span>
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                />

                <span className="mem-upload-overlay">
                  <Upload size={16} /> Change photo
                </span>
              </label>

              {selectedFileName && (
                <p className="mem-file-name">{selectedFileName}</p>
              )}

              <label className="mem-form-field">
                <span>Memory title *</span>

                <input
                  value={form.title}
                  onChange={(event) =>
                    setForm({ ...form, title: event.target.value })
                  }
                  placeholder="e.g. Family picnic"
                  maxLength={80}
                  required
                />
              </label>

              <div className="mem-form-row">
                <label className="mem-form-field">
                  <span>Category *</span>

                  <select
                    value={form.category}
                    onChange={(event) =>
                      setForm({ ...form, category: event.target.value })
                    }
                  >
                    <option>Family</option>
                    <option>Places</option>
                    <option>Special Moments</option>
                  </select>
                </label>

                <label className="mem-form-field">
                  <span>
                    <CalendarDays size={14} /> Date
                  </span>

                  <input
                    type="date"
                    value={form.date}
                    onChange={(event) =>
                      setForm({ ...form, date: event.target.value })
                    }
                  />
                </label>
              </div>

              <label className="mem-form-field">
                <span>Tell the story *</span>

                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="Who is in this photo? What makes this moment special?"
                  rows={4}
                  maxLength={600}
                  required
                />

                <small>{form.description.length}/600 characters</small>
              </label>

              {error && (
                <p className="mem-form-error" role="alert">
                  {error}
                </p>
              )}

              <div className="mem-modal-actions">
                <button
                  type="button"
                  className="mem-cancel-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="mem-save-button"
                  disabled={saving}
                >
                  <Check size={17} />
                  {saving
                    ? "Saving..."
                    : editingId !== null
                      ? "Save Changes"
                      : "Save Memory"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedPhoto && (
        <div
          className="mem-lightbox"
          role="presentation"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="mem-lightbox-content"
            role="dialog"
            aria-modal="true"
            aria-label={`Full-size photo: ${selectedPhoto.title}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="mem-lightbox-close"
              onClick={() => setSelectedPhoto(null)}
              aria-label="Close full-size photo"
            >
              <X size={24} />
            </button>

            <img
              className="mem-lightbox-image"
              src={selectedPhoto.image || FALLBACK_IMAGE}
              alt={selectedPhoto.title}
            />

            <div className="mem-lightbox-caption">
              <div className="mem-lightbox-caption-heading">
                <div>
                  <h2>{selectedPhoto.title}</h2>
                  <span>
                    {formatDate(selectedPhoto.date)} · {selectedPhoto.category}
                  </span>
                </div>

                <button
                  className="mem-lightbox-listen"
                  onClick={() => listenToMemory(selectedPhoto)}
                >
                  <Volume2 size={17} /> Listen
                </button>
              </div>

              <p>{selectedPhoto.description}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
