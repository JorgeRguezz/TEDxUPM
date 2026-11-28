import { expect, test } from "vitest";
import { isEmail, normalizeEmail } from "./email";

test("normalizeEmail", () => expect(normalizeEmail("  Ana@UPM.es ")).toBe("ana@upm.es"));
test("isEmail", () => {
  expect(isEmail("a@b.es")).toBe(true);
  expect(isEmail("a@b")).toBe(false);
  expect(isEmail("a".repeat(250) + "@b.es")).toBe(false);
});
