/** Read a sentence aloud with the browser speech synthesizer when available. */
export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

export function speakText(text: string, lang: string): boolean {
  if (!text.trim() || !isSpeechSynthesisSupported()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = lang === "ne" ? "ne-NP" : "en-US";
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
