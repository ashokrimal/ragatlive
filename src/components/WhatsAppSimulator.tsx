"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCheck, Droplet, Send, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { EASE } from "./Motion";

type ChatInteractive =
  | { type: "buttons"; body: string; buttons: Array<{ id: string; title: string }> }
  | { type: "list"; body: string; buttonText: string; sections: Array<{ title: string; rows: Array<{ id: string; title: string; description?: string }> }> };

interface ChatMessage {
  id: string;
  role: "bot" | "user";
  text: string;
  at: string;
  interactive?: ChatInteractive;
}

const GREETING =
  "Namaste 🙏 I'm the *RagatLive* bot.\n\nSend a blood request in English, Nepali or Roman Nepali. I'll post it and send you a live link.\n\nReply *DONE* when blood is arranged.";

const QUICK_PROMPTS = [
  "O+ ragat chahiyo Lumbini Hospital Butwal urgent 2 pint 9841234567",
  "Register donor A+ Kathmandu",
  "STATUS",
  "DONE",
];

function timestamp() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function RichText({ text }: { text: string }) {
  const tokens = text.split(/(\*[^*\n]+\*|https?:\/\/[^\s]+)/g);
  return (
    <span className="whitespace-pre-wrap break-words">
      {tokens.map((token, index) => {
        if (!token) return null;
        if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
          return (
            <strong key={index} className="font-bold">
              {token.slice(1, -1)}
            </strong>
          );
        }
        if (/^https?:\/\//.test(token)) {
          return (
            <a
              key={index}
              href={token}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#027eb5] underline"
            >
              {token}
            </a>
          );
        }
        return <span key={index}>{token}</span>;
      })}
    </span>
  );
}

export function WhatsAppSimulator() {
  const [waId, setWaId] = useState("+9779800000001");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "greeting", role: "bot", text: GREETING, at: timestamp() },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [lastCode, setLastCode] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: reduce ? "auto" : "smooth",
    });
  }, [messages, typing, reduce]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || typing) return;

    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text: trimmed, at: timestamp() },
    ]);
    setInput("");
    setTyping(true);

    try {
      const res = await fetch("/api/whatsapp/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ waId, text: trimmed }),
      });
      const data = (await res.json()) as {
        replies?: string[];
        code?: string | null;
        error?: string;
        interactive?: ChatInteractive | null;
      };
      const replies = data.replies ?? [
        data.error ?? "The bot is unavailable right now.",
      ];
      if (data.code) setLastCode(data.code);
      for (const reply of replies) {
        setMessages((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "bot", text: reply, at: timestamp() },
        ]);
      }
      if (data.interactive) {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "bot",
            text: data.interactive!.body,
            at: timestamp(),
            interactive: data.interactive!,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "bot",
          text: "Network error — the bot could not be reached.",
          at: timestamp(),
        },
      ]);
    } finally {
      setTyping(false);
    }
  }

  function reset() {
    setMessages([
      { id: "greeting", role: "bot", text: GREETING, at: timestamp() },
    ]);
    setLastCode(null);
    setInput("");
  }

  return (
    <div>
      <div className="mx-auto w-full max-w-[402px] overflow-hidden rounded-[2rem] border-[9px] border-ink bg-[#efeae2] shadow-[0_40px_80px_-40px_rgba(15,23,42,0.6)]">
        {/* WhatsApp header */}
        <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15">
            <Droplet className="h-4 w-4" fill="currentColor" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold leading-tight">
              RagatLive
            </p>
            <p className="flex items-center gap-1 text-[10px] text-white/70">
              <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
              online · blood request bot
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="rounded-md px-2 py-1 text-[10px] font-medium text-white/70 hover:bg-white/10 hover:text-white"
          >
            Reset
          </button>
        </div>

        {/* Chat body */}
        <div
          ref={scrollRef}
          className="scrollbar-thin h-[430px] space-y-2 overflow-y-auto px-3 py-4"
          style={{
            backgroundImage:
              "radial-gradient(rgba(15,23,42,0.045) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        >
          <div className="mx-auto mb-3 w-fit rounded-md bg-[#ffeecd] px-2.5 py-1 text-center text-[10px] text-[#8a6d3b] shadow-sm">
            Demo session · writes to the same live board
          </div>

          <AnimatePresence initial={false}>
            {messages.map((message) => (
              <motion.div
                key={message.id}
                layout={!reduce}
                initial={
                  reduce
                    ? { opacity: 0 }
                    : { opacity: 0, y: 12, scale: 0.97 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.26, ease: EASE }}
                className={cn(
                  "max-w-[85%] rounded-xl px-2.5 py-2 text-[12.5px] leading-relaxed text-slate-800 shadow-sm",
                  message.role === "user"
                    ? "ml-auto rounded-tr-sm bg-[#dcf8c6]"
                    : "rounded-tl-sm bg-white",
                )}
              >
                <RichText text={message.text} />
                <span className="mt-1 flex items-center justify-end gap-1 text-[9px] text-slate-400">
                  {message.at}
                  {message.role === "user" && (
                    <CheckCheck className="h-3 w-3 text-[#34b7f1]" />
                  )}
                </span>
                {message.role === "bot" && message.interactive?.type === "buttons" && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {message.interactive.buttons.map((button) => (
                      <button
                        key={button.id}
                        type="button"
                        disabled={typing}
                        onClick={() => void send(button.id)}
                        className="rounded-lg border border-[#0b806f]/30 bg-[#e9f7f2] px-2.5 py-1.5 text-[11px] font-semibold text-[#075e54] disabled:opacity-50"
                      >
                        {button.title}
                      </button>
                    ))}
                  </div>
                )}
                {message.role === "bot" && message.interactive?.type === "list" && (
                  <div className="mt-2 space-y-2">
                    <p className="text-[10px] font-semibold text-slate-500">{message.interactive.buttonText}</p>
                    {message.interactive.sections.map((section) => (
                      <div key={section.title}>
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">{section.title}</p>
                        <div className="grid grid-cols-2 gap-1">
                          {section.rows.map((row) => (
                            <button
                              key={row.id}
                              type="button"
                              disabled={typing}
                              onClick={() => void send(row.id)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-left text-[11px] font-semibold text-slate-700 disabled:opacity-50"
                            >
                              {row.title}
                              {row.description && <span className="block text-[9px] font-normal text-slate-400">{row.description}</span>}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            ))}

            {typing && (
              <motion.div
                key="typing"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="flex w-fit items-center gap-1 rounded-xl rounded-tl-sm bg-white px-3 py-2.5 shadow-sm"
              >
                {[0, 1, 2].map((dot) => (
                  <motion.span
                    key={dot}
                    className="h-1.5 w-1.5 rounded-full bg-slate-400"
                    animate={{ y: [0, -3, 0], opacity: [0.5, 1, 0.5] }}
                    transition={{
                      duration: 0.9,
                      repeat: Infinity,
                      delay: dot * 0.12,
                      ease: "easeInOut",
                    }}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Composer */}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            send(input);
          }}
          className="flex items-center gap-2 bg-[#f0f2f5] px-2.5 py-2.5"
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Type a message…"
            aria-label="Message the RagatLive bot"
            className="h-9 flex-1 rounded-full border border-slate-200 bg-white px-3.5 text-[12.5px] outline-none placeholder:text-slate-400 focus:border-[#075e54]/40"
          />
          <button
            type="submit"
            disabled={!input.trim() || typing}
            aria-label="Send message"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#075e54] text-white transition hover:bg-[#0b6f63] disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>

      <div className="mx-auto mt-3 max-w-[402px]">
        <label
          htmlFor="wa-id"
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-500"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-safe" />
          Your WhatsApp number
          <input
            id="wa-id"
            value={waId}
            onChange={(event) => setWaId(event.target.value)}
            className="ml-auto w-32 rounded border border-slate-200 px-2 py-0.5 text-right font-mono text-[10.5px] text-slate-700 outline-none focus:border-blood/50"
          />
        </label>

        <div className="scrollbar-thin mt-2 flex snap-x gap-1.5 overflow-x-auto pb-1">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => send(prompt)}
              disabled={typing}
              className="snap-start whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[10.5px] font-medium text-slate-600 transition hover:border-blood/30 hover:text-blood disabled:opacity-50"
            >
              {prompt.length > 44 ? `${prompt.slice(0, 42)}…` : prompt}
            </button>
          ))}
        </div>

        <AnimatePresence>
          {lastCode && (
            <motion.a
              key={lastCode}
              href={`/r/${lastCode}`}
              initial={{ opacity: 0, y: -8, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -8, height: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="mt-2 flex items-center justify-between overflow-hidden rounded-lg border border-green-200 bg-safe-soft px-3 py-2 text-[11px] font-semibold text-green-800"
            >
              {lastCode} is live on the board
              <span>Open →</span>
            </motion.a>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
