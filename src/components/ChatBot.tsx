"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, ChevronDown, MessageCircle, Send, X } from "lucide-react";
import { useLang } from "./LanguageProvider";

interface ChatLink {
  label: string;
  href: string;
}

interface ChatMessage {
  role: "bot" | "user";
  text: string;
  links?: ChatLink[];
}

/**
 * A fixed-reply assistant. It answers from a dictionary and links to the real
 * pages — no model, no key, no network call — so it can never promise something
 * the site does not do. Every reply exists in English and Nepali, and switches
 * with the language toggle.
 */
export function ChatBot() {
  const { t } = useLang();
  const chat = t.chat;

  const links = {
    post: { label: chat.linkPost, href: "/request" },
    donor: { label: chat.linkDonor, href: "/donor" },
    board: { label: chat.linkBoard, href: "/" },
    contributors: { label: chat.linkContributors, href: "/contributors" },
  };

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { role: "bot", text: chat.greeting, links: [links.post, links.donor, links.board] },
  ]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Language can change while the panel is open. Only the untouched greeting is
  // rewritten; a conversation already in progress keeps its own language.
  const greetingRef = useRef(chat.greeting);
  useEffect(() => {
    if (greetingRef.current === chat.greeting) return;
    greetingRef.current = chat.greeting;
    setMessages((previous) =>
      previous.length <= 1
        ? [{ role: "bot", text: chat.greeting, links: [links.post, links.donor, links.board] }]
        : previous,
    );
  }, [chat.greeting, links.post, links.donor, links.board]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  function replyFor(raw: string): ChatMessage {
    const q = raw.toLowerCase().trim();

    // Both the English wording and the Nepali/Roman Nepali a person is likely
    // to type, so the same question lands in the same answer.
    if (
      /(need|urgent|emergency|blood).*(now|urgent|emergency)|need blood|blood needed|रगत.*(चाहि|चाहियो|जरुरी)|अहिले.*रगत|रक्त.*चाहि/.test(
        q,
      )
    ) {
      return {
        role: "bot",
        text: chat.needNow,
        links: [links.post, links.board],
      };
    }
    if (/donor|register|donate|रक्तदाता|दर्ता|रगत दिन|रक्तदान/.test(q)) {
      return { role: "bot", text: chat.donorAnswer, links: [links.donor] };
    }
    if (/close|done|fulfil|fulfill|arranged|सकियो|मिल्यो|पूरा|बन्द/.test(q)) {
      return { role: "bot", text: chat.closeAnswer, links: [links.board] };
    }
    if (/number|phone|safe|privacy|hidden|नम्बर|फोन|सुरक्षित|गोप्य/.test(q)) {
      return { role: "bot", text: chat.phoneAnswer };
    }
    if (
      /compatib|group|who can donate|o\+|a\+|b\+|समूह|कुन.*(दिन|लिन)|मिल्ने/.test(q)
    ) {
      return { role: "bot", text: chat.groupsAnswer, links: [links.donor] };
    }
    if (/long|expire|hours|24|ttl|stay live|म्याद|कति बेर|घण्टा|२४/.test(q)) {
      return { role: "bot", text: chat.expiryAnswer };
    }
    if (/report|abuse|fake|scam|रिपोर्ट|झुटो|ठगी/.test(q)) {
      return { role: "bot", text: chat.reportAnswer };
    }
    if (/how|work|step|कसरी|कसरि/.test(q)) {
      return { role: "bot", text: chat.howAnswer, links: [links.post] };
    }
    if (/district|77|nepal|where|जिल्ला|नेपाल|७७/.test(q)) {
      return { role: "bot", text: chat.districtAnswer };
    }
    if (/contributor|github|open source|योगदान/.test(q)) {
      return {
        role: "bot",
        text: chat.contributorsAnswer,
        links: [links.contributors],
      };
    }

    return {
      role: "bot",
      text: chat.fallback,
      links: [links.post, links.donor, links.board],
    };
  }

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((previous) => [
      ...previous,
      { role: "user", text: trimmed },
      replyFor(trimmed),
    ]);
    setInput("");
  }

  function openLink(label: string) {
    setMessages((previous) => [
      ...previous,
      { role: "bot", text: chat.opening.replace("{page}", label) },
    ]);
    window.setTimeout(() => setOpen(false), 350);
  }

  const quickReplies = [
    chat.quickNow,
    chat.quickDonor,
    chat.quickClose,
    chat.quickPhone,
    chat.quickGroups,
    chat.quickExpiry,
  ];

  return (
    <>
      {open && (
        <div
          className="fixed bottom-20 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl sm:right-6"
          role="dialog"
          aria-label={chat.title}
        >
          <div className="flex items-center justify-between bg-blood px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4" />
              <span className="text-sm font-bold">{chat.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={chat.close}
              className="grid h-11 w-11 place-items-center rounded-md text-white/90 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            ref={scrollRef}
            aria-live="polite"
            aria-relevant="additions"
            className="max-h-80 space-y-3 overflow-y-auto bg-paper/40 p-4"
          >
            {messages.map((m, i) => (
              <div
                key={i}
                className={m.role === "user" ? "ml-8 text-right" : "mr-8"}
              >
                <div
                  className={
                    m.role === "user"
                      ? "inline-block rounded-2xl rounded-tr-sm bg-ink px-3 py-2 text-[13px] text-white"
                      : "inline-block rounded-2xl rounded-tl-sm border border-line bg-white px-3 py-2 text-[13px] text-ink"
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
                        onClick={() => openLink(l.label)}
                        className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-white px-2.5 py-1 text-[11px] font-semibold text-blood hover:border-blood"
                      >
                        {l.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-line bg-white p-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {quickReplies.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-paper px-2.5 py-1 text-[11px] font-medium text-ink-soft hover:border-blood hover:text-blood"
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
                placeholder={chat.askPlaceholder}
                aria-label={chat.askPlaceholder}
                className="h-11 flex-1 rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none placeholder:text-ink-soft focus:border-blood"
              />
              <button
                type="submit"
                aria-label={chat.send}
                className="grid h-11 w-11 place-items-center rounded-lg bg-blood text-white hover:bg-blood-dark"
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
        aria-label={open ? chat.close : chat.open}
        className="fixed bottom-4 right-4 z-50 grid h-12 w-12 place-items-center rounded-full bg-blood text-white shadow-lg transition-transform hover:-translate-y-0.5 hover:shadow-xl sm:right-6"
      >
        {open ? <ChevronDown className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
      </button>
    </>
  );
}
