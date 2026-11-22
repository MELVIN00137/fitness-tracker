export const COOKIE = "ft_session";

/** Session token derived from the app password; changing APP_PASSWORD logs out all devices. */
export async function sessionToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`fitness-tracker:${password}:${process.env.AUTH_SECRET ?? ""}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function authEnabled() {
  return !!process.env.APP_PASSWORD;
}

export async function isAuthed(cookieValue: string | undefined): Promise<boolean> {
  if (!authEnabled()) return true;
  if (!cookieValue) return false;
  return cookieValue === (await sessionToken(process.env.APP_PASSWORD!));
}
