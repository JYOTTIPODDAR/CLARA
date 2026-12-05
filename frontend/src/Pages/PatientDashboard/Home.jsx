
import { useCallback, useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Heart,
  Mic,
  Volume2,
  VolumeX,
  Power,
  Send,
  Sparkles,
  MessageCircle,
  Clock3,
  ShieldCheck,
  AlertCircle,
  Bot,
  UserRound,
} from "lucide-react";
import { api } from "../../services/api";
import { speakText, stopSpeaking } from "../../services/ttsService";
import {
  startWavRecording,
  stopWavRecording,
} from "../../services/audioRecorder";
import "./Home.css";

const starterPrompts = [
  "Tell me a story",
  "How will my day be?",
  "I feel lonely",
  "Help me relax",
];

const DEFAULT_VOICE_SETTINGS = {
  voice_mode: "preset",
  preset_voice_id: "indian_female_1",
  language: "hinglish",
  speed: 0.95,
  pitch: 1,
  speaking_style: "friendly",
  is_enabled: true,
};

function readCurrentPatient(patientId) {
  if (!patientId) return null;

  try {
    const patients = JSON.parse(
      localStorage.getItem("clara_demo_patients") || "[]"
    );

    if (!Array.isArray(patients)) return null;

    return (
      patients.find(
        (item) => String(item.id) === String(patientId)
      ) || null
    );
  } catch {
    return null;
  }
}

function createSessionId(patientId) {
  const randomPart =
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return `patient-${patientId || "unknown"}-${randomPart}`;
}

export default function Home() {
  const outletContext = useOutletContext() || {};

  const patientId =
    localStorage.getItem("clara_patient_id") || "";

  const patientData = readCurrentPatient(patientId);

  const patientName =
    outletContext.patientName || patientData?.name || "Friend";

  const [claraOn, setClaraOn] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [messages, setMessages] = useState([]);
  const [sessionMinutes, setSessionMinutes] = useState(0);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [processingVoice, setProcessingVoice] = useState(false);

  // Caregiver-configured voice settings
  const [voiceSettings, setVoiceSettings] = useState(
    DEFAULT_VOICE_SETTINGS
  );
  const [voiceSettingsLoaded, setVoiceSettingsLoaded] =
    useState(false);

  const onRef = useRef(false);
  const speakingRef = useRef(false);
  const voiceRef = useRef(true);
  const mountedRef = useRef(false);
  const processMessageRef = useRef(null);
  const welcomeSpokenRef = useRef(false);
  const messageIdRef = useRef(0);
  const requestInFlightRef = useRef(false);
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);

  const sessionIdRef = useRef(createSessionId(patientId));

  const addMessage = useCallback((role, text) => {
    messageIdRef.current += 1;

    setMessages((previous) => [
      ...previous,
      {
        id: messageIdRef.current,
        role,
        text,
        time: new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);
  }, []);

  // Browser speech is used only for the short welcome message and text chat.
  const speak = useCallback((text) => {
    if (!voiceRef.current || !("speechSynthesis" in window)) return;

    speakText({
      text,
      language: voiceSettings.language,
      presetVoiceId: voiceSettings.preset_voice_id,
      speed: voiceSettings.speed,
      pitch: voiceSettings.pitch,
      onStart: () => {
        if (!mountedRef.current) return;
        speakingRef.current = true;
        setSpeaking(true);
      },
      onEnd: () => {
        speakingRef.current = false;
        if (mountedRef.current) setSpeaking(false);
      },
      onError: () => {
        speakingRef.current = false;
        if (mountedRef.current) setSpeaking(false);
      },
    });
  }, [voiceSettings]);

  // Load the voice settings saved by the caregiver.
  useEffect(() => {
    let cancelled = false;

    const loadVoiceSettings = async () => {
      try {
        const result = await api.get(
          "/voice/patients/me/settings"
        );

        const savedSettings =
          result?.settings ||
          result?.data?.settings ||
          result?.data ||
          result;

        if (!cancelled && savedSettings) {
          setVoiceSettings({
            ...DEFAULT_VOICE_SETTINGS,
            ...savedSettings,
          });
        }
      } catch (settingsError) {
        console.error(
          "Unable to load CLARA voice settings:",
          settingsError
        );

        if (!cancelled) {
          setVoiceSettings(DEFAULT_VOICE_SETTINGS);
        }
      } finally {
        if (!cancelled) {
          setVoiceSettingsLoaded(true);
        }
      }
    };

    loadVoiceSettings();

    return () => {
      cancelled = true;
    };
  }, [patientId]);

  // Keep the effective voice state synchronized.
  useEffect(() => {
    voiceRef.current =
      voiceEnabled && voiceSettings.is_enabled !== false;
  }, [voiceEnabled, voiceSettings.is_enabled]);

  // Existing text-chat endpoint is retained.
  const processMessage = useCallback(
    async (rawMessage, allowTextWhileOff = false) => {
      const message = String(rawMessage || "").trim();
      if (!message) return;
      if (!onRef.current && !allowTextWhileOff) return;

      if (requestInFlightRef.current) {
        setError("Please wait for CLARA to finish the previous response.");
        return;
      }

      if (!patientId || !/^\d+$/.test(String(patientId))) {
        setError("Your patient account could not be identified. Please sign in again.");
        return;
      }

      setError("");
      requestInFlightRef.current = true;
      setSending(true);
      addMessage("patient", message);

      try {
        const result = await api.post(
          `/patients/${encodeURIComponent(patientId)}/chat`,
          { message, session_id: sessionIdRef.current }
        );
        const reply = result?.assistant_message?.content?.trim();

        if (!reply) {
          throw new Error("CLARA returned an empty response. Please try again.");
        }
        if (!mountedRef.current) return;
        addMessage("clara", reply);
        speak(reply);
      } catch (requestError) {
        if (!mountedRef.current) return;
        setError(requestError?.message || "I couldn't connect just now. Please try again.");
        addMessage("clara", "I'm sorry, I couldn't connect just now. Please try again in a moment.");
      } finally {
        requestInFlightRef.current = false;
        if (mountedRef.current) setSending(false);
      }
    },
    [addMessage, patientId, speak]
  );

  useEffect(() => {
    processMessageRef.current = processMessage;
  }, [processMessage]);

  const turnOn = useCallback(() => {
    if (!voiceSettingsLoaded) {
      setError("Please wait while CLARA loads your voice settings.");
      return;
    }
    if (!patientId || !/^\d+$/.test(String(patientId))) {
      setError("Your patient account could not be identified. Please sign in again.");
      return;
    }

    setError("");
    onRef.current = true;
    setClaraOn(true);
  }, [patientId, voiceSettingsLoaded]);

  const turnOff = useCallback(() => {
    onRef.current = false;
    setClaraOn(false);
    setListening(false);
    setRecording(false);
    setSpeaking(false);
    speakingRef.current = false;
    setError("");

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (recording) {
      stopWavRecording().catch(() => {});
    }
    stopSpeaking();
  }, [recording]);

  // Record patient voice, send WAV to the combined FastAPI pipeline,
  // then play the XTTS audio returned by /clara/chat.
  const handleVoiceRecording = async () => {
    if (!claraOn || sending || processingVoice) return;
    setError("");

    if (!recording) {
      try {
        await startWavRecording();
        setRecording(true);
        setListening(true);
      } catch (recordError) {
        setError(recordError?.message || "Could not access the microphone. Please allow microphone access.");
      }
      return;
    }

    setRecording(false);
    setListening(false);
    setProcessingVoice(true);
    setSending(true);

    try {
      const audioBlob = await stopWavRecording();
      if (!audioBlob || audioBlob.size === 0) {
        throw new Error("No audio was recorded. Please try again.");
      }

      const formData = new FormData();
      formData.append("audio", audioBlob, "patient_voice.wav");
      formData.append("language", "auto");

      const result = await api.upload("/clara/chat", formData);
      const transcript = result?.transcript?.trim();
      const reply = result?.clara_response?.trim();

      if (transcript) addMessage("patient", transcript);
      if (!reply) throw new Error("CLARA returned an empty response. Please try again.");
      addMessage("clara", reply);

      if (result?.audio_base64 && voiceRef.current) {
        const binary = window.atob(result.audio_base64);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) {
          bytes[index] = binary.charCodeAt(index);
        }

        const audioBlobResponse = new Blob([bytes], { type: "audio/wav" });
        const audioUrl = URL.createObjectURL(audioBlobResponse);
        audioUrlRef.current = audioUrl;
        const audio = new Audio(audioUrl);
        audioRef.current = audio;

        audio.onplay = () => {
          if (!mountedRef.current) return;
          speakingRef.current = true;
          setSpeaking(true);
        };
        audio.onended = () => {
          speakingRef.current = false;
          if (mountedRef.current) setSpeaking(false);
          URL.revokeObjectURL(audioUrl);
          if (audioUrlRef.current === audioUrl) audioUrlRef.current = null;
          if (audioRef.current === audio) audioRef.current = null;
        };
        audio.onerror = () => {
          speakingRef.current = false;
          if (mountedRef.current) {
            setSpeaking(false);
            setError("CLARA replied, but the audio could not be played.");
          }
          URL.revokeObjectURL(audioUrl);
          if (audioUrlRef.current === audioUrl) audioUrlRef.current = null;
          if (audioRef.current === audio) audioRef.current = null;
        };

        try {
          await audio.play();
        } catch {
          setError("Please click the page once and try playing CLARA's audio again.");
        }
      }
    } catch (voiceError) {
      if (mountedRef.current) {
        setError(voiceError?.message || "Voice processing failed. Please try again.");
      }
    } finally {
      if (mountedRef.current) {
        setProcessingVoice(false);
        setSending(false);
        setListening(false);
      }
    }
  };

  const handleSend = (event) => {
    event.preventDefault();

    const message = draft.trim();

    if (!message || sending) return;

    setDraft("");
    processMessageRef.current?.(message, true);
  };

  const handlePrompt = (prompt) => {
    if (sending) return;

    processMessageRef.current?.(prompt, true);
  };

  const toggleVoice = () => {
    setVoiceEnabled((previous) => {
      const next = !previous;
      voiceRef.current = next && voiceSettings.is_enabled !== false;
      if (!next) {
        stopSpeaking();
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
        }
        if (audioUrlRef.current) {
          URL.revokeObjectURL(audioUrlRef.current);
          audioUrlRef.current = null;
        }
        speakingRef.current = false;
        setSpeaking(false);
      }
      return next;
    });
  };

  useEffect(() => {
    mountedRef.current = true;

    if (!welcomeSpokenRef.current && voiceSettingsLoaded) {
      welcomeSpokenRef.current = true;
      const welcome = `Hello, ${patientName}! Welcome back. I'm here to listen, talk, and spend time with you.`;
      addMessage("clara", welcome);
      speak(welcome);
    }

    return () => {
      mountedRef.current = false;
      onRef.current = false;
      speakingRef.current = false;
      if (audioRef.current) audioRef.current.pause();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      stopWavRecording().catch(() => {});
      stopSpeaking();
    };
  }, [addMessage, patientName, speak, voiceSettingsLoaded]);

  useEffect(() => {
    if (!claraOn) return undefined;

    const interval = setInterval(() => {
      setSessionMinutes((minutes) => minutes + 1);
    }, 60000);

    return () => clearInterval(interval);
  }, [claraOn]);

  const effectiveVoiceEnabled =
    voiceEnabled && voiceSettings.is_enabled !== false;

  const statusText = !claraOn
    ? "CLARA is resting"
    : sending || processingVoice
      ? "CLARA is thinking"
      : speaking
        ? "CLARA is speaking"
        : listening
          ? "I'm listening to you"
          : "Ready when you are";

  return (
    <div className="ch-home">
      <section className="ch-welcome-scene">
        <div className="ch-scene-decoration ch-cloud-one" />
        <div className="ch-scene-decoration ch-cloud-two" />
        <div className="ch-scene-sun" />
        <div className="ch-scene-hill ch-hill-back" />
        <div className="ch-scene-hill ch-hill-front" />

        <div className="ch-welcome-copy">
          <span className="ch-eyebrow">
            <Sparkles size={15} /> YOUR CARING COMPANION
          </span>

          <h1>Hello, {patientName}!</h1>

          <p>
            Every day is a new chance for a little joy. I'm here to listen,
            talk, and spend time with you.
          </p>

          <div className="ch-status-pill">
            <span
              className={`ch-status-dot ${claraOn ? "is-active" : ""}`}
            />
            {statusText}
          </div>

          <div className="ch-main-controls">
            {!claraOn ? (
              <button className="ch-button-primary" onClick={turnOn}>
                <Power size={18} />
                Turn on CLARA
              </button>
            ) : (
              <button className="ch-button-stop" onClick={turnOff}>
                <Power size={18} />
                Turn off CLARA
              </button>
            )}

            <button
              className="ch-button-secondary"
              onClick={toggleVoice}
              title={
                effectiveVoiceEnabled
                  ? "Mute CLARA voice"
                  : "Enable CLARA voice"
              }
            >
              {effectiveVoiceEnabled ? (
                <Volume2 size={18} />
              ) : (
                <VolumeX size={18} />
              )}
              {effectiveVoiceEnabled ? "Voice on" : "Voice off"}
            </button>
          </div>
        </div>

        <div className={`ch-character ${speaking ? "is-speaking" : ""}`}>
          <div className="ch-character-glow" />

          <div className="ch-character-halo">
            <Heart size={22} fill="currentColor" />
          </div>

          <div className="ch-character-head">
            <div className="ch-character-hair" />

            <div className="ch-character-face">
              <span className="ch-eye ch-eye-left" />
              <span className="ch-eye ch-eye-right" />
              <span className="ch-cheek ch-cheek-left" />
              <span className="ch-cheek ch-cheek-right" />
              <span className="ch-character-smile" />
            </div>
          </div>

          <div className="ch-character-body">
            <Heart size={27} fill="currentColor" />
          </div>

          <div className="ch-character-shadow" />

          <div className="ch-character-caption">
            <Sparkles size={15} />
            <span>Here for you</span>
          </div>
        </div>

        <div className="ch-scene-flower ch-flower-one">✿</div>
        <div className="ch-scene-flower ch-flower-two">✿</div>
      </section>

      <section className="ch-content-grid">
        <div className="ch-main-column">
          <section className="ch-conversation-card">
            <div className="ch-card-heading">
              <div className="ch-heading-icon">
                <MessageCircle size={21} />
              </div>

              <div>
                <h2>Let's talk together</h2>
                <p>A friendly space to share whatever is on your mind.</p>
              </div>

              <span className="ch-secure-label">
                <ShieldCheck size={15} /> Your space
              </span>
            </div>

            <div className="ch-conversation-status">
              <div
                className={`ch-listening-orb ${listening ? "active" : ""}`}
              >
                {speaking ? (
                  <Volume2 size={22} />
                ) : listening ? (
                  <Mic size={22} />
                ) : (
                  <Bot size={22} />
                )}
              </div>

              <div>
                <strong>{statusText}</strong>
                <p>
                  {!claraOn
                    ? "Turn on CLARA when you're ready to talk."
                    : sending
                      ? "I'm thinking about what you said."
                      : speaking
                        ? "Listen to my reply. I'll listen again afterward."
                        : listening
                          ? "Go ahead. I'm paying attention."
                          : "Please wait a moment..."}
                </p>
              </div>

              {claraOn && (
                <span className="ch-live-label">
                  <span /> ON
                </span>
              )}
            </div>

            {error && (
              <div className="ch-error-message" role="alert">
                <AlertCircle size={19} />
                <span>{error}</span>
                <button
                  onClick={() => setError("")}
                  aria-label="Dismiss error"
                >
                  ×
                </button>
              </div>
            )}

            <div className="ch-messages" aria-live="polite">
              {messages.length === 0 && (
                <div className="ch-empty-chat">
                  <div className="ch-empty-icon">
                    <Heart size={25} />
                  </div>
                  <strong>Your conversation starts here</strong>
                  <p>Turn on CLARA or type a message below.</p>
                </div>
              )}

              {messages.map((message) => (
                <div
                  className={`ch-message-row ${
                    message.role === "patient"
                      ? "from-patient"
                      : "from-clara"
                  }`}
                  key={message.id}
                >
                  <div className="ch-message-avatar">
                    {message.role === "patient" ? (
                      <UserRound size={18} />
                    ) : (
                      <Heart size={18} />
                    )}
                  </div>

                  <div className="ch-message-content">
                    <div className="ch-message-meta">
                      <strong>
                        {message.role === "patient" ? "You" : "CLARA"}
                      </strong>
                      <span>{message.time}</span>
                    </div>
                    <p>{message.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="ch-prompt-area">
              <span className="ch-prompt-title">TRY SAYING</span>

              <div className="ch-prompt-list">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    className="ch-prompt-button"
                    onClick={() => handlePrompt(prompt)}
                    disabled={sending}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "center", margin: "16px 0" }}>
              <button
                type="button"
                className={recording ? "ch-button-stop" : "ch-button-primary"}
                onClick={handleVoiceRecording}
                disabled={!claraOn || sending || processingVoice}
                title={!claraOn ? "Turn on CLARA first" : recording ? "Stop and send recording" : "Start voice recording"}
              >
                <Mic size={18} />
                {recording ? "Stop & Send Voice" : processingVoice ? "Processing voice..." : "Speak to CLARA"}
              </button>
            </div>

            <form className="ch-message-form" onSubmit={handleSend}>
              <input
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Type a message to CLARA..."
                aria-label="Type a message to CLARA"
                disabled={sending}
              />

              <button
                type="submit"
                disabled={!draft.trim() || sending}
                aria-label="Send message"
              >
                <Send size={19} />
              </button>
            </form>

            <p className="ch-input-hint">
              {sending
                ? "CLARA is preparing a response..."
                : claraOn
                  ? "Tap Speak to CLARA, talk, then tap Stop & Send Voice."
                  : "Typing is available even when voice mode is OFF."}
            </p>
          </section>
        </div>

        <aside className="ch-side-column">
          <section className="ch-side-card ch-care-card">
            <div className="ch-side-card-icon">
              <Heart size={22} />
            </div>

            <h3>A gentle reminder</h3>

            <p>
              You matter. Take things one step at a time, and remember that
              it's always okay to ask for help.
            </p>

            <div className="ch-reminder-footer">
              <Sparkles size={16} /> You are not alone
            </div>
          </section>

          <section className="ch-side-card ch-session-card">
            <div className="ch-side-title">
              <Clock3 size={19} />
              <h3>Today's session</h3>
            </div>

            <div className="ch-session-stat">
              <span className="ch-session-stat-icon">
                <MessageCircle size={18} />
              </span>

              <div>
                <strong>{messages.length}</strong>
                <span>Conversation messages</span>
              </div>
            </div>

            <div className="ch-session-stat">
              <span className="ch-session-stat-icon">
                <Clock3 size={18} />
              </span>

              <div>
                <strong>{sessionMinutes} min</strong>
                <span>Time with CLARA while ON</span>
              </div>
            </div>

            <div className="ch-session-note">
              <ShieldCheck size={16} />
              This is a friendly companion, not an emergency service.
            </div>
          </section>

          <section className="ch-side-card ch-help-card">
            <div className="ch-side-title">
              <Heart size={19} />
              <h3>Need your caregiver?</h3>
            </div>

            <p>
              You can reach out to your caregiver whenever you need support.
            </p>

            <button
              className="ch-caregiver-link"
              onClick={() =>
                (window.location.href = "/patient-dashboard/caregiver")
              }
            >
              <MessageCircle size={17} />
              Call caregiver
            </button>
          </section>
        </aside>
      </section>

      <footer className="ch-home-footer">
        <Heart size={15} fill="currentColor" />
        Made with care by CLARA
        <span>Small moments, meaningful connections.</span>
      </footer>
    </div>
  );
}
