/** Initials from display name: 1–2 letters (first + last word, or first letters of one word). */
export function founderInitials(displayName: string): string {
  const cleaned = displayName.trim().replace(/\s+/g, " ");
  if (!cleaned) return "F";
  const parts = cleaned.split(" ").filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0]?.[0] ?? "";
    const last = parts[parts.length - 1]?.[0] ?? "";
    const pair = `${first}${last}`.toUpperCase();
    return pair.slice(0, 2) || "F";
  }
  const word = parts[0] ?? "";
  const letters = Array.from(word).filter((ch) => /\p{L}|\p{N}/u.test(ch));
  if (letters.length === 0) return "F";
  if (letters.length === 1) return letters[0]!.toUpperCase();
  return `${letters[0]}${letters[1]}`.toUpperCase();
}

export function timeGreeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
