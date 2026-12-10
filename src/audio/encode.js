// Codifica MP3 (lamejs).
function floatTo16BitPCM(float32Array) {
  const output = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i += 1) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    output[i] = s < 0 ? s * 32768 : s * 32767;
  }
  return output;
}

export async function encodeAudioBufferToMp3(audioBuffer, onProgress) {
  if (!window.lamejs) {
    throw new Error("lamejs not loaded.");
  }
  const sampleRate = audioBuffer.sampleRate;
  const channels = Math.min(2, audioBuffer.numberOfChannels);
  const encoder = new window.lamejs.Mp3Encoder(channels, sampleRate, 192);
  const left = audioBuffer.getChannelData(0);
  const right = channels === 2 ? audioBuffer.getChannelData(1) : null;
  const blockSize = 1152;
  const mp3Chunks = [];

  for (let i = 0; i < left.length; i += blockSize) {
    // ogni tanto si lascia respirare la pagina, così la barra avanza
    if (onProgress && i % (blockSize * 200) === 0) {
      onProgress(i / left.length);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const leftChunk = floatTo16BitPCM(left.subarray(i, i + blockSize));
    let mp3buf;
    if (channels === 2 && right) {
      const rightChunk = floatTo16BitPCM(right.subarray(i, i + blockSize));
      mp3buf = encoder.encodeBuffer(leftChunk, rightChunk);
    } else {
      mp3buf = encoder.encodeBuffer(leftChunk);
    }
    if (mp3buf.length > 0) {
      mp3Chunks.push(new Uint8Array(mp3buf));
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    mp3Chunks.push(new Uint8Array(tail));
  }

  return new Blob(mp3Chunks, { type: "audio/mpeg" });
}

export function getBufferPeak(audioBuffer) {
  let peak = 0;
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch += 1) {
    const data = audioBuffer.getChannelData(ch);
    for (let i = 0; i < data.length; i += 1) {
      const abs = Math.abs(data[i]);
      if (abs > peak) {
        peak = abs;
      }
    }
  }
  return peak;
}
