"use client";

import { useEffect, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { useLang } from "./LanguageProvider";

interface SpeechResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechEventLike {
  results: ArrayLike<SpeechResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

/**
 * Voice input button for the request form. It uses the browser's Speech
 * Recognition API when available, shows a visible text label, and announces
 * its state through a live region.
 */
export interface VoiceButtonLabels {
  start: string;
  listening: string;
  done: string;
  unavailable: string;
  error: string;
}

export function VoiceButton({
  onTranscript,
  className = "",
  labels,
}: {
  onTranscript: (text: string) => void;
  className?: string;
  labels?: VoiceButtonLabels;
}) {
  const { lang, t } = useLang();
  const r: VoiceButtonLabels = labels ?? {
    start: t.requestForm.voiceStart,
    listening: t.requestForm.voiceListening,
    done: t.requestForm.voiceDone,
    unavailable: t.requestForm.voiceUnavailable,
    error: t.requestForm.voiceError,
  };
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    setSupported(getRecognitionCtor() !== null);
  }, []);

  function start() {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      setStatus(r.unavailable);
      return;
    }
    if (listening) return;

    setStatus("");
    const recognition = new Ctor();
    recognition.lang = lang === "ne" ? "ne-NP" : "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .filter((item) => item.isFinal)
        .map((item) => item[0].transcript)
        .join(" ")
        .trim();
      if (text) {
        onTranscript(text);
        setStatus(r.done);
      }
    };
    recognition.onerror = () => {
      setStatus(r.error);
    };
    recognition.onend = () => {
      setListening(false);
    };

    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      setStatus(r.error);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={start}
        disabled={supported === false || listening}
        aria-pressed={listening}
        className="btn btn-outline min-h-11 px-4 text-[13px] disabled:opacity-60"
      >
        {listening ? (
          <MicOff className="h-4 w-4" aria-hidden />
        ) : (
          <Mic className="h-4 w-4" aria-hidden />
        )}
        <span>{listening ? r.listening : r.start}</span>
      </button>
      <p
        role="status"
        aria-live="polite"
        className="mt-1.5 text-[11px] text-ink-soft"
      >
        {status || (supported === false ? r.unavailable : "")}
      </p>
    </div>
  );
}
