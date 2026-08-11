import { describe, expect, it } from "vitest";
import { usernameToAuthEmail } from "./auth";

describe("usuario de acceso", () => {
  it("convierte el usuario visible en el correo técnico de Supabase", () => {
    expect(usernameToAuthEmail(" Margarita68 ", "admin@example.com")).toBe("admin@example.com");
  });

  it("conserva un correo escrito directamente", () => {
    expect(usernameToAuthEmail("MARGARITA@EJEMPLO.COM", "admin@example.com")).toBe("margarita@ejemplo.com");
  });
});
