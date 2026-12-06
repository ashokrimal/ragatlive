"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, ChevronDown, MessageCircle, Send, X } from "lucide-react";

type Role = "bot" | "user";

interface ChatLink {
  label: string;
  href: string;
}

interface ChatMessage {
  role: Role;
  text: string;
  links?: ChatLink[];
}

const GREETING: ChatMessage = {
  role: "bot",
  text: "Hi — I'm the RagatLive assistant. I can help you post a request, register as a donor, or explain how the board works. Pick a question below or type your own.",
  links: [
    { label: "Post a request", href: "/request" },
    { label: "Become a donor", href: "/donor" },
    { label: "Live board", href: "/" },
  ],
};

const QUICK_REPLIES = [
  "I need blood now",
  "How do I register as a donor?",
  "How does a request close?",
  "Is my phone number safe?",
  "What blood groups can donate to whom?",
  "How long does a request stay live?",
];

function replyFor(input: string): ChatMessage {
  const q = input.toLowerCase().trim();

  if (/(need|urgent|emergency|ragat|blood).*(now|urgent|emergency)|need blood|blood needed/.test(q)) {
    return {
      role: "bot",
      text: "Post a request in four fields — blood group, units, hospital, city/district — plus your phone. You get one short live link to share in WhatsApp groups. The moment blood is arranged, mark it fulfilled and your number disappears.",
      links: [
        { label: "Post a request", href: "/request" },
        { label: "See the live board", href: "/" },
      ],
    };
  }
  if (/donor|register|donate/.test(q)) {
    return {
      role: "bot",
      text: "Register with your name, blood group, district and phone. You only get alerted for compatible groups in your district, at most once per request, and only after a 90-day gap since your last donation.",
      links: [{ label: "Become a donor", href: "/donor" }],
    };
  }
  if (/close|done|fulfil|fulfill|arranged/.test(q)) {
    return {
      role: "bot",
      text: "Reply DONE on WhatsApp or tap 'Mark fulfilled' on the request page using the last four digits of the contact number. The board flips to FULFILLED and the contact number is hidden everywhere.",
      links: [{ label: "Live board", href: "/" }],
    };
  }
  if (/number|phone|safe|privacy|hidden/.test(q)) {
    return {
      role: "bot",
      text: "Your contact number is shown only while a request is ACTIVE. Once it is fulfilled, cancelled or expired, it is hidden from the board and from shared links. RagatLive never asks for a password or account.",
    };
  }
  if (/compatib|group|who can donate|o\+|a\+|b\+/.test(q)) {
    return {
      role: "bot",
      text: "O- can donate to anyone; AB+ can receive from anyone. A donor must be the same district and a compatible group. Exact compatibility is checked when alerting donors.",
      links: [{ label: "Become a donor", href: "/donor" }],
    };
  }
  if (/long|expire|hours|24|ttl|stay live/.test(q)) {
    return {
      role: "bot",
      text: "An ACTIVE request expires automatically after 24 hours. You can also close it early once blood is arranged.",
    };
  }
  if (/report|abuse|fake|scam/.test(q)) {
    return {
      role: "bot",
      text: "Every request page has a 'Report' button. Reports are reviewed and a request is taken down only after multiple distinct reporters — one person cannot remove a request alone.",
    };
  }
  if (/how|work|step/.test(q)) {
    return {
      role: "bot",
      text: "Three steps: post a request in 30 seconds, share one live link, close it once blood is arranged. No login, no app install. Works on a 3G connection.",
      links: [{ label: "Post a request", href: "/request" }],
    };
  }
  if (/district|77|nepal|where/.test(q)) {
    return {
      role: "bot",
      text: "RagatLive covers all 77 districts of Nepal. Pick your district when posting; donors are matched within the same district.",
    };
  }
  if (/contributor|github|open source/.test(q)) {
    return {
      role: "bot",
      text: "RagatLive is open source under the MIT licence. You can see contributors and the code on GitHub.",
      links: [{ label: "Contributors", href: "/contributors" }],
    };
  }

  return {
    role: "bot",
    text: "I'm not sure about that yet. Try one of the quick questions, or post a request / register as a donor directly.",
    links: [
      { label: "Post a request", href: "/request" },
      { label: "Become a donor", href: "/donor" },
      { label: "Live board", href: "/" },
    ],
  };
}

export function ChatBot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: "user", text: trimmed }, replyFor(trimmed)]);
    setInput("");
  }

  return (
    <>
      {open && (
        <div
          className="fixed bottom-20 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:right-6"
          role="dialog"
          aria-label="RagatLive assistant"
        >
          <div className="flex items-center justify-between bg-blood px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4" />
              <span className="text-sm font-bold">RagatLive assistant</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="rounded-md p-1 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={scrollRef} className="max-h-80 space-y-3 overflow-y-auto bg-paper/40 p-4">
            {messages.map((m, i) => (
              <div
                key={i}
                className={m.role === "user" ? "ml-8 text-right" : "mr-8"}
              >
                <div
                  className={
                    m.role === "user"
                      ? "inline-block rounded-2xl rounded-tr-sm bg-ink px-3 py-2 text-[13px] text-white"
                      : "inline-block rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-3 py-2 text-[13px] text-ink"
                  }
                >
                  {m.text}
                </div>
                {m.links && m.links.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.links.map((l) => (
                      <Link
                        key={l.href}
                        href={l.href}
                        className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blood hover:border-blood"
                      >
                        {l.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 bg-white p-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_REPLIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="rounded-full border border-slate-200 bg-paper px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-blood hover:text-blood"
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question…"
                aria-label="Ask the assistant"
                className="h-9 flex-1 rounded-lg border border-slate-200 bg-paper px-3 text-[13px] outline-none focus:border-blood"
              />
              <button
                type="submit"
                aria-label="Send"
                className="grid h-9 w-9 place-items-center rounded-lg bg-blood text-white hover:bg-red-700"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close assistant" : "Open assistant"}
        className="fixed bottom-4 right-4 z-50 grid h-12 w-12 place-items-center rounded-full bg-blood text-white shadow-lg transition-transform hover:-translate-y-0.5 hover:shadow-xl sm:right-6"
      >
        {open ? <ChevronDown className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
      </button>
    </>
  );
}
