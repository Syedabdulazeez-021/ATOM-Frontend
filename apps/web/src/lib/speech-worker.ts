/// <reference lib="webworker" />
import {
  env,
  ModelRegistry,
  pipeline,
  type AutomaticSpeechRecognitionPipeline,
} from "@huggingface/transformers";

/** What the page sends. Without audio, it only asks to get ready. */
export type SpeechRequest = { id: number; audio?: Float32Array };
export type SpeechReply =
  | { type: "download"; percent: number }
  | { type: "ready" }
  | { type: "text"; id: number; text: string }
  | { type: "error"; id: number; reason: "download" | "transcribe"; detail: string };

const TASK = "automatic-speech-recognition";
const MODEL = "onnx-community/whisper-tiny.en";
const OPTIONS = { dtype: "q8", device: "wasm" } as const;
const DOWNLOAD_TRIES = 3;
const RETRY_MS = 1000;

env.allowLocalModels = false;

let engine: Promise<AutomaticSpeechRecognitionPipeline> | null = null;
const reply = (message: SpeechReply) => self.postMessage(message);

/** Downloads the model the first time. After that the browser has kept a copy. */
async function load() {
  const isSaved = await ModelRegistry.is_pipeline_cached(TASK, MODEL, OPTIONS).catch(() => false);
  if (!isSaved) reply({ type: "download", percent: 0 });
  for (let triesLeft = DOWNLOAD_TRIES - 1; ; triesLeft--) {
    try {
      const loaded = await pipeline(TASK, MODEL, {
        ...OPTIONS,
        progress_callback: (info) => {
          if (!isSaved && info.status === "progress_total") {
            reply({ type: "download", percent: Math.floor(info.progress) });
          }
        },
      });
      reply({ type: "ready" });
      return loaded;
    } catch (error) {
      // Files that did arrive are kept, so another try only gets the rest.
      if (triesLeft === 0) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
}

self.onmessage = async ({ data: { id, audio } }: MessageEvent<SpeechRequest>) => {
  let recognize: AutomaticSpeechRecognitionPipeline;
  try {
    engine ??= load();
    recognize = await engine;
  } catch (error) {
    // Forget the failed try, so the next one starts again.
    engine = null;
    reply({ type: "error", id, reason: "download", detail: String(error) });
    return;
  }
  if (!audio) return;
  try {
    // Long recordings are read in pieces that overlap a little.
    const { text } = await recognize(audio, { chunk_length_s: 30, stride_length_s: 5 });
    // Noises come back as "[MUSIC]" or "(coughing)". Keep only the words.
    reply({ type: "text", id, text: text.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim() });
  } catch (error) {
    reply({ type: "error", id, reason: "transcribe", detail: String(error) });
  }
};
