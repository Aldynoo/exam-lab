export const PROFESSOR_NAME = "Aldin Idrizoski";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const ALPHABET = LETTERS + DIGITS;

/** Username the professor can edit before the account is saved. */
export function usernameFromName(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 32);
  return slug || "profesor";
}

/** Readable password, at least 10 characters, with no ambiguous glyphs. */
export function generatePassword(length = 14): string {
  const size = Math.max(10, length);
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]);
  chars[0] = LETTERS[bytes[0] % LETTERS.length];
  chars[1] = DIGITS[bytes[1] % DIGITS.length];
  return chars.join("");
}
