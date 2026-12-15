import { downsample, encodeWav } from './wav';

const TARGET_RATE = 16_000;
export const MAX_TURN_SECONDS = 150;

const WORKLET = `
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) this.port.postMessage(channel.slice(0));
    return true;
  }
}
registerProcessor('tap', Tap);
`;

/**
 * Records one turn as WAV until the clerk stops it. Browsers record WebM or MP4 by default,
 * which Plotweaver's transcription does not take, so this taps raw samples and writes the WAV.
 */
export class TurnRecorder {
  #stream: MediaStream | null = null;
  #context: AudioContext | null = null;
  #node: AudioWorkletNode | null = null;
  #source: MediaStreamAudioSourceNode | null = null;
  #chunks: Float32Array[] = [];
  #length = 0;

  /** `onLevel` gets a 0..1 loudness for the meter. `onLimit` fires at the time limit. */
  async start(onLevel: (level: number) => void, onLimit: () => void): Promise<void> {
    if (!this.#context) {
      this.#stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      this.#context = new AudioContext();
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
      await this.#context.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      this.#source = this.#context.createMediaStreamSource(this.#stream);
    }
    await this.#context.resume();
    this.#chunks = [];
    this.#length = 0;
    const limit = this.#context.sampleRate * MAX_TURN_SECONDS;
    let stopped = false;
    this.#node = new AudioWorkletNode(this.#context, 'tap');
    this.#node.port.onmessage = (event: MessageEvent<Float32Array>) => {
      if (stopped) return;
      const chunk = event.data;
      this.#chunks.push(chunk);
      this.#length += chunk.length;
      let sum = 0;
      for (let i = 0; i < chunk.length; i++) sum += chunk[i]! * chunk[i]!;
      onLevel(Math.min(1, Math.sqrt(sum / chunk.length) * 8));
      if (this.#length >= limit) {
        stopped = true;
        onLimit();
      }
    };
    this.#source!.connect(this.#node);
  }

  get seconds(): number {
    return this.#context ? this.#length / this.#context.sampleRate : 0;
  }

  /** Stops and returns the turn as WAV, or null if it was too short to hold any words. */
  stop(): Uint8Array | null {
    if (!this.#context || !this.#node) return null;
    this.#source?.disconnect(this.#node);
    this.#node.port.onmessage = null;
    this.#node = null;
    const rate = this.#context.sampleRate;
    if (this.#length / rate < 0.6) return null;
    const samples = new Float32Array(this.#length);
    let offset = 0;
    for (const chunk of this.#chunks) {
      samples.set(chunk, offset);
      offset += chunk.length;
    }
    this.#chunks = [];
    return encodeWav(downsample(samples, rate, TARGET_RATE), TARGET_RATE);
  }

  close(): void {
    this.#stream?.getTracks().forEach((track) => track.stop());
    void this.#context?.close();
    this.#stream = null;
    this.#context = null;
    this.#source = null;
  }
}
