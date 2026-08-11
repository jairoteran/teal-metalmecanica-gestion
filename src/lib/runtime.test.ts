import { describe, expect, it } from "vitest";
import { shouldUseE2EFixtures } from "./runtime";

describe("modo de datos de prueba", () => {
  it("nunca permite ejemplos en producción", () => {
    expect(shouldUseE2EFixtures("production", "1")).toBe(false);
  });

  it("permite fixtures únicamente durante pruebas locales", () => {
    expect(shouldUseE2EFixtures("development", "1")).toBe(true);
  });
});
