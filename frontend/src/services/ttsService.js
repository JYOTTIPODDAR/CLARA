
const getAvailableVoices = () => {
  if (
    typeof window === "undefined" ||
    !("speechSynthesis" in window)
  ) {
    return [];
  }

  return window.speechSynthesis.getVoices();
};

export const getSupportedVoices = (language = "hi") => {
  const voices = getAvailableVoices();

  const prefix =
    language === "en" ? "en" : "hi";

  return voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith(prefix)
  );
};

// Resolve the selected preset using voices available in the browser.
const resolvePresetVoice = (presetVoiceId, language) => {
  const voices = getAvailableVoices();

  if (!voices.length) return null;

  const preset = (
    presetVoiceId || "indian_female_1"
  ).toLowerCase();

  const isEnglishPreset = preset.startsWith("english");

  const isMale =
    preset.includes("male") &&
    !preset.includes("female");

  // English presets always use English voices.
  // Indian presets follow the caregiver-selected language.
  const targetPrefix =
    isEnglishPreset || language === "en"
      ? "en"
      : "hi";

  const languageVoices = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith(targetPrefix)
  );

  if (!languageVoices.length) {
    return null;
  }

  // Match the exact voices detected in your Chrome browser.
  const preferredNames = isMale
    ? targetPrefix === "en"
      ? [
          "Google UK English Male",
          "Microsoft Mark",
          "Microsoft David",
        ]
      : ["Google हिन्दी"]
    : targetPrefix === "en"
      ? [
          "Google UK English Female",
          "Microsoft Zira",
        ]
      : ["Google हिन्दी"];

  for (const preferredName of preferredNames) {
    const matchingVoice = languageVoices.find(
      (voice) =>
        voice.name.toLowerCase() ===
        preferredName.toLowerCase()
    );

    if (matchingVoice) {
      return matchingVoice;
    }
  }

  // Gender-keyword fallback for other installed browsers.
  const maleKeywords = [
    "male",
    "hemant",
    "madhur",
    "david",
    "mark",
    "guy",
    "james",
    "daniel",
  ];

  const femaleKeywords = [
    "female",
    "kalpana",
    "swara",
    "zira",
    "samantha",
    "aria",
    "jenny",
  ];

  const keywords = isMale
    ? maleKeywords
    : femaleKeywords;

  const matchingVoice = languageVoices.find((voice) => {
    const name = voice.name.toLowerCase();

    return keywords.some((keyword) =>
      name.includes(keyword)
    );
  });

  if (matchingVoice) {
    return matchingVoice;
  }

  // Hindi currently has only one detected browser voice.
  // English falls back to the first available English voice.
  return languageVoices[0];
};

export const speakText = ({
  text,
  language = "hi",
  presetVoiceId = "indian_female_1",
  speed = 0.95,
  pitch = 1,
  onStart,
  onEnd,
  onError,
}) => {
  if (
    typeof window === "undefined" ||
    !("speechSynthesis" in window)
  ) {
    onError?.(
      "Speech synthesis is not supported by this browser."
    );
    return;
  }

  if (!text || !text.trim()) {
    onError?.("Please enter some text to speak.");
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);

  const preset = (
    presetVoiceId || "indian_female_1"
  ).toLowerCase();

  const isEnglishPreset = preset.startsWith("english");

  const targetLanguage =
    isEnglishPreset || language === "en"
      ? "en"
      : "hi";

  utterance.lang =
    targetLanguage === "en" ? "en-IN" : "hi-IN";

  utterance.rate = Number(speed) || 0.95;
  utterance.pitch = Number(pitch) || 1;

  const selectedVoice = resolvePresetVoice(
    presetVoiceId,
    language
  );

  if (selectedVoice) {
    utterance.voice = selectedVoice;
    utterance.lang = selectedVoice.lang;
  }

  utterance.onstart = () => {
    onStart?.();
  };

  utterance.onend = () => {
    onEnd?.();
  };

  utterance.onerror = (event) => {
    onError?.(
      event.error || "Speech playback failed."
    );
  };

  window.speechSynthesis.speak(utterance);
};

export const stopSpeaking = () => {
  if (
    typeof window !== "undefined" &&
    "speechSynthesis" in window
  ) {
    window.speechSynthesis.cancel();
  }
};
