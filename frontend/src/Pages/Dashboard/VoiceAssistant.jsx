
import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  Volume2,
  Upload,
  Trash2,
  Play,
  Square,
  Save,
  RefreshCw,
  ShieldCheck,
  User,
  Settings,
  AudioLines,
  AlertCircle,
  CheckCircle,
} from "lucide-react";

import { api, handleLogout } from "../../services/api";
import { speakText, stopSpeaking } from "../../services/ttsService";
import "./VoiceAssistant.css";

const MAX_FILE_SIZE = 20 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [".wav", ".mp3", ".m4a"];

const DEFAULT_SETTINGS = {
  voice_mode: "preset",
  preset_voice_id: "indian_female_1",
  language: "hi",
  speed: 0.95,
  pitch: 1,
  speaking_style: "calm",
  is_enabled: true,
};

const VoiceAssistant = () => {
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState(
    localStorage.getItem("clara_patient_id") || ""
  );

  const [presets, setPresets] = useState([]);
  const [profile, setProfile] = useState(null);
  const [consent, setConsent] = useState(false);
  const [relationship, setRelationship] = useState("son");

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  const [selectedFile, setSelectedFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [textToSpeak, setTextToSpeak] = useState("");

  const [loadingPatients, setLoadingPatients] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fileInputRef = useRef(null);

  // --------------------------------
  // Load initial data
  // --------------------------------

  useEffect(() => {
    loadPatients();
    loadPresets();

    return () => {
      stopSpeaking();

      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
    // Initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --------------------------------
  // Load caregiver's patients
  // --------------------------------

  const loadPatients = async () => {
    try {
      setLoadingPatients(true);
      setError("");

      const role = localStorage.getItem("clara_user_role");
      const token = localStorage.getItem("clara_access_token");

      if (role !== "caregiver" || !token) {
        setPatients([]);
        setPatientId("");
        localStorage.removeItem("clara_patient_id");
        setError("Please login as a caregiver to access patients.");
        return;
      }

      const data = await api.get("/patients/");

      const activePatients = (Array.isArray(data) ? data : []).filter(
        (patient) =>
          patient.is_active !== false && patient.is_active !== 0
      );

      setPatients(activePatients);

      const savedPatientId = localStorage.getItem("clara_patient_id");

      const savedPatientExists = activePatients.some(
        (patient) => String(patient.id) === String(savedPatientId)
      );

      if (savedPatientExists) {
        setPatientId(String(savedPatientId));
      } else if (activePatients.length > 0) {
        const firstPatientId = String(activePatients[0].id);

        setPatientId(firstPatientId);
        localStorage.setItem("clara_patient_id", firstPatientId);
      } else {
        setPatientId("");
        localStorage.removeItem("clara_patient_id");
        setProfile(null);
        setSettings(DEFAULT_SETTINGS);
        setError(
          "No active patients found. Please add a patient from Patient Profiles."
        );
      }
    } catch (err) {
      console.error("Patient loading error:", err);

      if (err.message?.includes("401")) {
        await handleLogout();
        return;
      }

      setError(err.message || "Unable to load patients.");
    } finally {
      setLoadingPatients(false);
    }
  };

  // --------------------------------
  // Load available voice presets
  // --------------------------------

  const loadPresets = async () => {
    try {
      const data = await api.get("/voice/presets");
      setPresets(Array.isArray(data) ? data : data?.presets || []);
    } catch (err) {
      console.error("Preset loading error:", err);
    }
  };

  // --------------------------------
  // Patient selection
  // --------------------------------

  const handlePatientChange = (value) => {
    setPatientId(value);

    if (value) {
      localStorage.setItem("clara_patient_id", value);
    } else {
      localStorage.removeItem("clara_patient_id");
    }

    setProfile(null);
    setSettings(DEFAULT_SETTINGS);
    setSelectedFile(null);
    setConsent(false);
    clearAudioPreview();
    setMessage("");
    setError("");
  };

  // --------------------------------
  // Audio preview cleanup
  // --------------------------------

  const clearAudioPreview = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }

    setAudioUrl("");
  };

  // --------------------------------
  // Load selected patient's voice data
  // --------------------------------

  const loadVoiceProfile = async () => {
    if (!patientId) {
      setError("Please select a patient first.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setMessage("");

      // Load settings and profile independently.
      // A missing voice profile (404) must not prevent
      // saved voice settings from loading.

      const [profileResult, settingsResult] = await Promise.allSettled([
        api.get(`/voice/patients/${patientId}/profile`),
        api.get(`/voice/patients/${patientId}/settings`),
      ]);

      // Settings are essential for this operation.
      if (settingsResult.status === "rejected") {
        throw settingsResult.reason;
      }

      // Apply saved settings even if the voice profile is missing.
      setSettings({
        ...DEFAULT_SETTINGS,
        ...settingsResult.value,
      });

      // Profile request succeeded.
      if (profileResult.status === "fulfilled") {
        const profileData = profileResult.value;

        setProfile({
          ...profileData.voice_profile,
          consent: profileData.consent || null,
        });

        setMessage("Patient voice settings loaded successfully.");
        return;
      }

      // Profile request failed, but settings have already loaded.
      const profileError = profileResult.reason;

      if (profileError?.message?.includes("401")) {
        await handleLogout();
        return;
      }

      setProfile(null);

      if (
        profileError?.message?.includes("404") ||
        profileError?.message?.toLowerCase().includes("not found")
      ) {
        setMessage(
          "Voice settings loaded successfully. No saved voice profile found for this patient. You can upload a profile if needed."
        );
      } else {
        setError(
          profileError?.message ||
            "Voice settings loaded, but the voice profile could not be loaded."
        );
      }
    } catch (err) {
      console.error("Voice profile loading error:", err);

      if (err.message?.includes("401")) {
        await handleLogout();
        return;
      }

      // Do not overwrite settings with defaults if profile loading fails.
      setError(err.message || "Unable to load voice settings.");
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------
  // Update voice settings locally
  // --------------------------------

  const updateSetting = (key, value) => {
    setSettings((previous) => {
      const nextSettings = {
        ...previous,
        [key]: value,
      };

      // When language changes, keep the selected preset compatible.
      if (key === "language" && previous.voice_mode === "preset") {
        const selectedPreset = presets.find(
          (preset) =>
            (preset.id || preset.voice_id) === previous.preset_voice_id
        );

        const selectedPresetLanguages = Array.isArray(selectedPreset?.language)
          ? selectedPreset.language
          : [];

        if (
          selectedPreset &&
          !selectedPresetLanguages.includes(value)
        ) {
          const compatiblePreset = presets.find((preset) => {
            const supportedLanguages = Array.isArray(preset.language)
              ? preset.language
              : [];

            return supportedLanguages.includes(value);
          });

          if (compatiblePreset) {
            nextSettings.preset_voice_id =
              compatiblePreset.id || compatiblePreset.voice_id;
          }
        }
      }

      // When preset changes, keep the current language supported.
      if (key === "preset_voice_id" && previous.voice_mode === "preset") {
        const selectedPreset = presets.find(
          (preset) => (preset.id || preset.voice_id) === value
        );

        const supportedLanguages = Array.isArray(selectedPreset?.language)
          ? selectedPreset.language
          : [];

        if (
          supportedLanguages.length > 0 &&
          !supportedLanguages.includes(previous.language)
        ) {
          nextSettings.language = supportedLanguages[0];
        }
      }

      return nextSettings;
    });
  };

  // --------------------------------
  // File selection and validation
  // --------------------------------

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    setSelectedFile(null);
    setError("");
    setMessage("");

    if (!file) return;

    const extension = file.name
      .substring(file.name.lastIndexOf("."))
      .toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setError("Only WAV, MP3 and M4A audio files are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("File size must be less than or equal to 20 MB.");
      event.target.value = "";
      return;
    }

    if (file.size === 0) {
      setError("Selected audio file is empty.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
  };

  // --------------------------------
  // Upload voice profile
  // --------------------------------

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!patientId) {
      setError("Please select a patient first.");
      return;
    }

    if (!selectedFile) {
      setError("Please select an audio file.");
      return;
    }

    if (!consent) {
      setError("Please confirm the required voice consent.");
      return;
    }

    if (!relationship) {
      setError("Please select your relationship with the patient.");
      return;
    }

    try {
      setUploading(true);
      setError("");
      setMessage("");

      const formData = new FormData();

      formData.append("file", selectedFile);
      formData.append("consent_confirmed", "true");
      formData.append("speaker_relationship", relationship);

      const result = await api.upload(
        `/voice/patients/${patientId}/profile`,
        formData
      );

      setProfile({
        ...result.voice_profile,
        consent: result.consent || null,
      });

      setSelectedFile(null);
      setConsent(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      setMessage("Voice profile uploaded successfully.");
    } catch (err) {
      console.error("Voice upload error:", err);

      if (err.message?.includes("401")) {
        await handleLogout();
        return;
      }

      setError(err.message || "Unable to upload voice profile.");
    } finally {
      setUploading(false);
    }
  };

  // --------------------------------
  // Save voice settings
  // --------------------------------

  const saveVoiceSettings = async () => {
    if (!patientId) {
      setError("Please select a patient first.");
      return;
    }

    if (settings.voice_mode === "custom") {
      if (!profile) {
        setError("Upload a voice profile before selecting custom voice.");
        return;
      }

      if (!profile.consent?.consent_confirmed) {
        setError("Confirmed consent is required for custom voice.");
        return;
      }
    }

    try {
      setSavingSettings(true);
      setError("");
      setMessage("");

      const result = await api.put(
        `/voice/patients/${patientId}/settings`,
        settings
      );

      // Backend returns saved settings inside result.settings.
      // Fallback supports a direct settings response.
      setSettings({
        ...DEFAULT_SETTINGS,
        ...(result?.settings || result || {}),
      });

      setMessage("Voice settings saved successfully.");
    } catch (err) {
      console.error("Settings saving error:", err);

      if (err.message?.includes("401")) {
        await handleLogout();
        return;
      }

      setError(err.message || "Unable to save voice settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  // --------------------------------
  // Preview uploaded voice recording
  // --------------------------------

  const handlePreview = async () => {
    if (!patientId || !profile) {
      setError("No voice profile available.");
      return;
    }

    try {
      setError("");
      setMessage("");

      const token = localStorage.getItem("clara_access_token");

      const response = await fetch(
        `http://127.0.0.1:8000/voice/patients/${patientId}/profile/audio`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 401) {
        await handleLogout();
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to load voice recording.");
      }

      clearAudioPreview();

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      setAudioUrl(url);
      setMessage("Voice recording ready to preview.");
    } catch (err) {
      console.error("Audio preview error:", err);
      setError(err.message || "Unable to preview recording.");
    }
  };

  // --------------------------------
  // Delete voice profile
  // --------------------------------

  const handleDelete = async () => {
    if (!patientId || !profile) {
      setError("No voice profile available to delete.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this voice profile?"
    );

    if (!confirmed) return;

    try {
      setDeleting(true);
      setError("");
      setMessage("");

      await api.delete(`/voice/patients/${patientId}/profile`);

      setProfile(null);
      setSettings((previous) => ({
        ...previous,
        voice_mode: "preset",
        preset_voice_id: "indian_female_1",
      }));

      clearAudioPreview();

      setMessage("Voice profile deleted successfully.");
    } catch (err) {
      console.error("Voice deletion error:", err);

      if (err.message?.includes("401")) {
        await handleLogout();
        return;
      }

      setError(err.message || "Unable to delete voice profile.");
    } finally {
      setDeleting(false);
    }
  };

  // --------------------------------
  // Text-to-speech
  // --------------------------------

  const handleSpeak = () => {
    if (!textToSpeak.trim()) {
      setError("Please enter some text to speak.");
      return;
    }

    if (!settings.is_enabled) {
      setError("Voice assistant is currently disabled.");
      return;
    }

    if (settings.voice_mode === "custom") {
      setError(
        "Custom voice playback is not connected yet. Please select a preset voice."
      );
      return;
    }

    setError("");
    setMessage("");

    speakText({
      text: textToSpeak,
      language: settings.language,
      presetVoiceId: settings.preset_voice_id,
      speed: settings.speed,
      pitch: settings.pitch,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => {
        setIsSpeaking(false);
        setError("Unable to play speech.");
      },
    });
  };

  const handleStopSpeaking = () => {
    stopSpeaking();
    setIsSpeaking(false);
  };

  // --------------------------------
  // Render
  // --------------------------------

  return (
    <div className="voice-assistant-page">

      <div className="voice-header">
        <div>
          <h1>
            <Mic size={28} />
            Voice Assistant
          </h1>
          <p>
            Configure voice preferences and manage patient voice profiles.
          </p>
        </div>
      </div>

      {message && (
        <div className="voice-message success">
          <CheckCircle size={18} />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="voice-message error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Patient Selection */}

      <section className="voice-card">
        <div className="voice-card-header">
          <div className="voice-card-icon">
            <User size={22} />
          </div>

          <div>
            <h2>Select Patient</h2>
            <p>Select a patient to manage their voice settings.</p>
          </div>
        </div>

        <div className="voice-patient-row">
          <div className="voice-field">
            <label htmlFor="patientId">Patient</label>

            <select
              id="patientId"
              value={patientId}
              onChange={(event) =>
                handlePatientChange(event.target.value)
              }
              disabled={loadingPatients}
            >
              <option value="">Select a patient</option>

              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name} (ID: {patient.id})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="voice-primary-btn"
            onClick={loadVoiceProfile}
            disabled={!patientId || loading}
          >
            {loading ? "Loading..." : "Load Patient"}
          </button>

          <button
            type="button"
            className="voice-secondary-btn"
            onClick={loadPatients}
            disabled={loadingPatients}
            title="Refresh patient list"
          >
            <RefreshCw size={17} />
            {loadingPatients ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {patients.length === 0 && !loadingPatients && (
          <p className="voice-helper-text">
            No active patients available. Add a patient from Patient Profiles.
          </p>
        )}
      </section>

      {/* Voice Settings */}

      <section className="voice-card">
        <div className="voice-card-header">
          <div className="voice-card-icon">
            <Settings size={22} />
          </div>

          <div>
            <h2>Personalized Voice Settings</h2>
            <p>Customize how CLARA communicates with the patient.</p>
          </div>
        </div>

        <div className="voice-setting-group">
          <label>Voice Mode</label>

          <div className="voice-radio-group">
            <label className="voice-radio-option">
              <input
                type="radio"
                name="voiceMode"
                value="preset"
                checked={settings.voice_mode === "preset"}
                onChange={() => updateSetting("voice_mode", "preset")}
              />
              <span>Preset Voice</span>
            </label>

            <label className="voice-radio-option">
              <input
                type="radio"
                name="voiceMode"
                value="custom"
                checked={settings.voice_mode === "custom"}
                onChange={() => updateSetting("voice_mode", "custom")}
              />
              <span>Custom Family Voice</span>
            </label>
          </div>
        </div>

        {settings.voice_mode === "preset" && (
          <div className="voice-field">
            <label htmlFor="presetVoice">Select Preset Voice</label>

            <select
              id="presetVoice"
              value={settings.preset_voice_id}
              onChange={(event) =>
                updateSetting("preset_voice_id", event.target.value)
              }
            >
              {presets.length > 0 ? (
                presets.map((preset) => (
                  <option
                    key={preset.id || preset.voice_id}
                    value={preset.id || preset.voice_id}
                  >
                    {preset.name || preset.label || preset.id}
                  </option>
                ))
              ) : (
                <>
                  <option value="indian_female_1">
                    Indian Female Voice
                  </option>
                  <option value="indian_male_1">
                    Indian Male Voice
                  </option>
                </>
              )}
            </select>
          </div>
        )}

        {settings.voice_mode === "custom" && (
          <div className="voice-info-box">
            <ShieldCheck size={20} />
            <div>
              <strong>Family Voice Consent Required</strong>
              <p>
                A voice profile and confirmed consent are required before
                custom voice settings can be saved. Custom voice generation
                is not currently connected to playback.
              </p>
            </div>
          </div>
        )}

        <div className="voice-settings-grid">

          <div className="voice-field">
            <label htmlFor="language">Language</label>

            <select
              id="language"
              value={settings.language}
              onChange={(event) =>
                updateSetting("language", event.target.value)
              }
            >
              <option value="hi">Hindi</option>
              <option value="hinglish">Hinglish</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="voice-field">
            <label htmlFor="speakingStyle">Speaking Style</label>

            <select
              id="speakingStyle"
              value={settings.speaking_style}
              onChange={(event) =>
                updateSetting("speaking_style", event.target.value)
              }
            >
              <option value="calm">Calm</option>
              <option value="friendly">Friendly</option>
              <option value="gentle">Gentle</option>
            </select>
          </div>

        </div>

        <div className="voice-slider-group">
          <div className="voice-slider-heading">
            <label htmlFor="speed">Speaking Speed</label>
            <span>{Number(settings.speed).toFixed(2)}x</span>
          </div>

          <input
            id="speed"
            type="range"
            min="0.7"
            max="1.3"
            step="0.05"
            value={settings.speed}
            onChange={(event) =>
              updateSetting("speed", Number(event.target.value))
            }
          />
        </div>

        <div className="voice-slider-group">
          <div className="voice-slider-heading">
            <label htmlFor="pitch">Voice Pitch</label>
            <span>{Number(settings.pitch).toFixed(2)}</span>
          </div>

          <input
            id="pitch"
            type="range"
            min="0.8"
            max="1.2"
            step="0.05"
            value={settings.pitch}
            onChange={(event) =>
              updateSetting("pitch", Number(event.target.value))
            }
          />
        </div>

        <label className="voice-checkbox-option">
          <input
            type="checkbox"
            checked={settings.is_enabled}
            onChange={(event) =>
              updateSetting("is_enabled", event.target.checked)
            }
          />
          <span>Enable Voice Assistant</span>
        </label>

        <button
          type="button"
          className="voice-primary-btn"
          onClick={saveVoiceSettings}
          disabled={!patientId || savingSettings}
        >
          <Save size={17} />
          {savingSettings ? "Saving..." : "Save Voice Settings"}
        </button>
      </section>

      {/* Text to Speech */}

      <section className="voice-card">
        <div className="voice-card-header">
          <div className="voice-card-icon">
            <Volume2 size={22} />
          </div>

          <div>
            <h2>CLARA Text-to-Speech</h2>
            <p>Generate speech using the selected browser voice.</p>
          </div>
        </div>

        <div className="voice-field">
          <label htmlFor="speechText">Enter Text</label>

          <textarea
            id="speechText"
            rows="4"
            placeholder="Type something for CLARA to speak..."
            value={textToSpeak}
            onChange={(event) => setTextToSpeak(event.target.value)}
          />
        </div>

        <div className="voice-action-row">
          <button
            type="button"
            className="voice-primary-btn"
            onClick={handleSpeak}
            disabled={!settings.is_enabled || isSpeaking}
          >
            <Play size={17} />
            Speak
          </button>

          <button
            type="button"
            className="voice-secondary-btn"
            onClick={handleStopSpeaking}
            disabled={!isSpeaking}
          >
            <Square size={17} />
            Stop
          </button>
        </div>

        <div className="voice-info-box">
          <AudioLines size={20} />
          <div>
            <strong>Browser Speech Synthesis</strong>
            <p>
              Speech playback uses voices available in your browser.
              Custom family voice cloning is not connected yet.
            </p>
          </div>
        </div>
      </section>

      {/* Family Voice Recording Upload */}

      <section className="voice-card">
        <div className="voice-card-header">
          <div className="voice-card-icon">
            <Upload size={22} />
          </div>

          <div>
            <h2>Family Voice Recording</h2>
            <p>Upload an authorized family voice recording.</p>
          </div>
        </div>

        <form onSubmit={handleUpload}>

          <div className="voice-field">
            <label htmlFor="voiceFile">Choose Audio File</label>

            <input
              ref={fileInputRef}
              id="voiceFile"
              type="file"
              accept=".wav,.mp3,.m4a,audio/*"
              onChange={handleFileChange}
            />

            <small>
              Supported formats: WAV, MP3, M4A. Maximum size: 20 MB.
            </small>
          </div>

          {selectedFile && (
            <div className="voice-selected-file">
              <AudioLines size={18} />
              <span>{selectedFile.name}</span>
              <span>
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
              </span>
            </div>
          )}

          <div className="voice-field">
            <label htmlFor="relationship">
              Your Relationship with Patient
            </label>

            <select
              id="relationship"
              value={relationship}
              onChange={(event) => setRelationship(event.target.value)}
            >
              <option value="son">Son</option>
              <option value="daughter">Daughter</option>
              <option value="spouse">Spouse</option>
              <option value="parent">Parent</option>
              <option value="sibling">Sibling</option>
              <option value="other">Other</option>
            </select>
          </div>

          <label className="voice-checkbox-option">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />

            <span>
              I confirm that I have the required permission to upload and
              use this person's voice recording.
            </span>
          </label>

          <div className="voice-info-box">
            <ShieldCheck size={20} />
            <div>
              <strong>Voice Privacy & Consent</strong>
              <p>
                This checkbox records the caregiver's confirmation.
                It does not independently verify the speaker's identity
                or consent.
              </p>
            </div>
          </div>

          <button
            type="submit"
            className="voice-primary-btn"
            disabled={!patientId || !selectedFile || !consent || uploading}
          >
            <Upload size={17} />
            {uploading ? "Uploading..." : "Upload Voice Profile"}
          </button>

        </form>
      </section>

      {/* Saved Voice Profile */}

      <section className="voice-card">
        <div className="voice-card-header">
          <div className="voice-card-icon">
            <Mic size={22} />
          </div>

          <div>
            <h2>Saved Voice Profile</h2>
            <p>Manage the uploaded voice recording.</p>
          </div>
        </div>

        {profile ? (
          <div className="voice-profile-details">

            <div className="voice-profile-status">
              <CheckCircle size={20} />
              <span>Voice profile uploaded</span>
            </div>

            <div className="voice-profile-info">
              <p>
                <strong>File Name:</strong>{" "}
                {profile.filename || profile.file_name || "Voice recording"}
              </p>

              <p>
                <strong>Relationship:</strong>{" "}
                {profile.consent?.speaker_relationship ||
                  relationship}
              </p>

              <p>
                <strong>Consent Status:</strong>{" "}
                {profile.consent?.consent_confirmed
                  ? "Confirmed"
                  : "Not confirmed"}
              </p>

              {profile.created_at && (
                <p>
                  <strong>Uploaded:</strong>{" "}
                  {new Date(profile.created_at).toLocaleString()}
                </p>
              )}
            </div>

            <div className="voice-action-row">
              <button
                type="button"
                className="voice-primary-btn"
                onClick={handlePreview}
              >
                <Play size={17} />
                Preview Recording
              </button>

              <button
                type="button"
                className="voice-danger-btn"
                onClick={handleDelete}
                disabled={deleting}
              >
                <Trash2 size={17} />
                {deleting ? "Deleting..." : "Delete Profile"}
              </button>
            </div>

            {audioUrl && (
              <div className="voice-audio-player">
                <audio controls src={audioUrl}>
                  Your browser does not support audio playback.
                </audio>
              </div>
            )}

          </div>
        ) : (
          <div className="voice-empty-state">
            <Mic size={34} />
            <h3>No Voice Profile Found</h3>
            <p>
              Upload a family voice recording to create a saved voice profile.
            </p>
          </div>
        )}
      </section>

    </div>
  );
};

export default VoiceAssistant;
