export function usernameToAuthEmail(username: string, adminEmail: string) {
  const normalized = username.trim().toLowerCase();
  if (normalized === "margarita68") return adminEmail.trim().toLowerCase();
  return normalized.includes("@") ? normalized : `${normalized}@teal.local`;
}
