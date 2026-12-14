import { useEffect, useRef, useState } from "react";
import type { SpeechReply, SpeechRequest } from "@/lib/speech-worker";

type Status = "idle" | "starting" | "listening" | "writing";
/** One go at speaking: from pressing the microphone until the words are written. */
type Session = {
  id: number;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  context?: AudioContext;
  meter?: ReturnType<typeof setInterval>;
  loudest: number;
};

const METER_MS = 80;
const QUIET_LIMIT_MS = 5000;
const QUIET_LEVEL = 0.01;
/** The speech model needs sound at this speed. */
const SAMPLE_RATE = 16_000;

const unknownProblem = "Voice typing stopped. Please try again.";
const notSupported = "This browser can't record sound. Update it or try another browser.";
const noWords = "I didn't catch any words. Try again a little closer to the microphone.";
const downloadFailed =
  "The voice model couldn't be downloaded. Check your internet and try again. A work or school network may block it.";
const problems: Record<string, string> = {
  NotAllowedError:
    "The microphone is blocked. Allow it with the icon next to the web address, then try again.",
  NotFoundError: "No microphone found. Connect one and try again.",
  NotReadableError: "Another app is using the microphone. Close it and try again.",
};

/** The speech engine is big, so the whole website shares one. */
let worker: Worker | null = null;
let lastId = 0;

function closeMicrophone(current: Session) {
  clearInterval(current.meter);
  current.stream?.getTracks().forEach((track) => track.stop());
  if (current.context && current.context.state !== "closed") void current.context.close();
}

/**
 * Turns speech into text on this device. The sound is never sent anywhere.
 * `onText` gets the words once the person stops speaking.
 */
export function useDictation(onText: (text: string) => void) {
  const session = useRef<Session | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  /** How loud the microphone is right now, from 0 to 1. */
  const [level, setLevel] = useState(0);
  /** How much of the model has arrived, or null when nothing is downloading. */
  const [download, setDownload] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  /** Ends at once and drops the recording. */
  function cancel() {
    const current = session.current;
    session.current = null;
    setStatus("idle");
    setLevel(0);
    if (!current) return;
    if (current.recorder) current.recorder.onstop = null;
    closeMicrophone(current);
  }

  function fail(code: string, message = problems[code] ?? unknownProblem) {
    console.warn("Voice typing:", code);
    setProblem(message);
    cancel();
  }

  /** Stops recording and starts writing the words down. */
  function stop() {
    const current = session.current;
    if (current?.recorder?.state === "recording") current.recorder.stop();
    else if (status !== "writing") cancel();
  }

  function getWorker() {
    if (worker) return worker;
    const created = new Worker(new URL("./speech-worker.ts", import.meta.url), { type: "module" });
    // The worker's own code couldn't be loaded.
    created.addEventListener("error", () => {
      created.terminate();
      if (worker === created) worker = null;
    });
    worker = created;
    return created;
  }

  async function start() {
    cancel();
    setProblem(null);
    if (!navigator.mediaDevices || !("MediaRecorder" in window)) {
      return fail("not-supported", notSupported);
    }
    const current: Session = { id: ++lastId, loudest: 0 };
    session.current = current;
    setStatus("starting");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (session.current === current) fail(error instanceof Error ? error.name : "unknown");
      return;
    }
    // It may have been cancelled while the browser asked for permission.
    if (session.current !== current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    current.stream = stream;

    try {
      const recorder = new MediaRecorder(stream);
      const parts: Blob[] = [];
      recorder.ondataavailable = ({ data }) => parts.push(data);
      recorder.onstart = () => {
        if (session.current === current) setStatus("listening");
      };
      recorder.onstop = () => void write(current, new Blob(parts));
      current.recorder = recorder;
      recorder.start();
      watchVolume(current, stream);
      // Get the engine ready while the person is still speaking.
      listenTo(getWorker(), current);
      send({ id: current.id });
    } catch (error) {
      fail(String(error));
    }
  }

  function send(request: SpeechRequest) {
    getWorker().postMessage(request, request.audio ? [request.audio.buffer] : []);
  }

  function listenTo(engine: Worker, current: Session) {
    const stopListening = () => {
      engine.removeEventListener("message", handleMessage);
      engine.removeEventListener("error", handleError);
      setDownload(null);
    };
    const handleError = () => {
      stopListening();
      if (session.current === current) fail("worker-failed", downloadFailed);
    };
    const handleMessage = ({ data }: MessageEvent<SpeechReply>) => {
      if (session.current !== current) return stopListening();
      if (data.type === "download") setDownload(data.percent);
      else if (data.type === "ready") setDownload(null);
      else if (data.id !== current.id) return;
      else if (data.type === "error") {
        stopListening();
        fail(data.detail, data.reason === "download" ? downloadFailed : unknownProblem);
      } else {
        stopListening();
        cancel();
        if (data.text) latestOnText.current(data.text);
        else setProblem(noWords);
      }
    };
    engine.addEventListener("message", handleMessage);
    engine.addEventListener("error", handleError);
  }

  async function write(current: Session, recording: Blob) {
    closeMicrophone(current);
    setLevel(0);
    if (session.current !== current) return;
    // The model makes up words when there is only silence.
    if (current.loudest < QUIET_LEVEL) return fail("silence", noWords);
    setStatus("writing");
    try {
      const decoder = new OfflineAudioContext(1, 1, SAMPLE_RATE);
      const sound = await decoder.decodeAudioData(await recording.arrayBuffer());
      if (session.current === current) {
        send({ id: current.id, audio: sound.getChannelData(0).slice() });
      }
    } catch (error) {
      if (session.current === current) fail(String(error));
    }
  }

  /** Shows how loud it is, and says so when the microphone stays silent. */
  function watchVolume(current: Session, stream: MediaStream) {
    const context = new AudioContext();
    current.context = context;
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const startedAt = performance.now();
    let hasWarned = false;

    current.meter = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const volume = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
      current.loudest = Math.max(current.loudest, volume);
      setLevel(Math.min(1, volume * 8));

      const isQuiet = current.loudest < QUIET_LEVEL;
      if (hasWarned && !isQuiet) {
        hasWarned = false;
        setProblem(null);
      }
      if (hasWarned || !isQuiet || performance.now() - startedAt < QUIET_LIMIT_MS) return;
      hasWarned = true;
      console.warn("Voice typing: microphone is silent");
      const name = stream.getAudioTracks()[0]?.label || "your microphone";
      setProblem(
        `I can't hear anything from ${name}. Check that it isn't muted, or choose another microphone in your browser.`,
      );
    }, METER_MS);
  }

  const latestOnText = useRef(onText);
  useEffect(() => {
    latestOnText.current = onText;
  });

  // Never keep recording in a hidden tab or after leaving the page.
  useEffect(() => {
    const stopWhenHidden = () => {
      const recorder = session.current?.recorder;
      if (document.hidden && recorder?.state === "recording") recorder.stop();
    };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", stopWhenHidden);
      cancel();
    };
  }, []);

  return { status, level, download, problem, start, stop, cancel };
}
