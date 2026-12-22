// Microfono per il tuner: un AudioContext suo, senza i filtri pensati per le chiamate.

export async function openMic() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("The microphone needs HTTPS or localhost, and a recent browser.");
  }
  // creato subito, ancora dentro il gesto dell'utente (iOS)
  const Context = window.AudioContext || window.webkitAudioContext;
  const context = new Context();
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    await context.resume();
  } catch (error) {
    stream?.getTracks().forEach((track) => track.stop());
    void context.close();
    if (error.name === "NotAllowedError") throw new Error("Microphone access denied. Allow it in the browser settings.");
    if (error.name === "NotFoundError") throw new Error("No microphone found.");
    throw new Error(`Microphone unavailable: ${error.message}`);
  }
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  context.createMediaStreamSource(stream).connect(analyser);

  return {
    sampleRate: context.sampleRate,
    /** Ultimi `size` campioni. */
    read(buffer) {
      if (analyser.fftSize !== buffer.length) analyser.fftSize = buffer.length;
      analyser.getFloatTimeDomainData(buffer);
    },
    resume: () => context.resume(),
    close() {
      stream.getTracks().forEach((track) => track.stop());
      void context.close();
    },
  };
}
