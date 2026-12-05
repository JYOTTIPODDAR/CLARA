
let audioContext = null;
let mediaStream = null;
let source = null;
let processor = null;
let audioChunks = [];

export async function startWavRecording() {
  if (mediaStream) {
    throw new Error("Recording is already active.");
  }

  mediaStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  audioContext = new AudioContext();
  source = audioContext.createMediaStreamSource(mediaStream);
  processor = audioContext.createScriptProcessor(4096, 1, 1);

  audioChunks = [];

  processor.onaudioprocess = (event) => {
    const input = event.inputBuffer.getChannelData(0);
    audioChunks.push(new Float32Array(input));
  };

  source.connect(processor);
  processor.connect(audioContext.destination);
}

export async function stopWavRecording() {
  if (!audioContext || !mediaStream) {
    throw new Error("No active recording found.");
  }

  processor.disconnect();
  source.disconnect();

  const sampleRate = audioContext.sampleRate;

  mediaStream.getTracks().forEach((track) => track.stop());

  await audioContext.close();

  const totalLength = audioChunks.reduce(
    (total, chunk) => total + chunk.length,
    0
  );

  const samples = new Float32Array(totalLength);
  let offset = 0;

  for (const chunk of audioChunks) {
    samples.set(chunk, offset);
    offset += chunk.length;
  }

  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  function writeString(position, text) {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(position + i, text.charCodeAt(i));
    }
  }

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let position = 44;

  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      position,
      sample < 0 ? sample * 32768 : sample * 32767,
      true
    );
    position += 2;
  }

  // Reset recorder state
  audioContext = null;
  mediaStream = null;
  source = null;
  processor = null;
  audioChunks = [];

  return new Blob([buffer], { type: "audio/wav" });
}
