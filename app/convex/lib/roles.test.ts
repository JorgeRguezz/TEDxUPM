import { expect, test } from "vitest";
import { atLeast } from "./roles";

test("atLeast", () => {
  expect(atLeast("admin", "staff")).toBe(true);
  expect(atLeast("staff", "admin")).toBe(false);
  expect(atLeast("speaker", "attendee")).toBe(true);
  expect(atLeast("speaker", "staff")).toBe(false);
});
