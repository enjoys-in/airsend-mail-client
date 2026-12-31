import assert from "node:assert/strict";
import {
  CLASSIC_THEME,
  chosenNow,
  sameLook,
  effectivePreset,
  hexToHslTriplet,
  readAppearance,
  resolveIsDark,
  themeVariables,
  type Appearance,
} from "./appearance";

const look = (over: Partial<Appearance>): Appearance => ({ ...readAppearance({})!, ...over });

// readAppearance: null when never chosen; defaults for unknown values
assert.equal(readAppearance(undefined), null);
assert.equal(readAppearance("dark"), null);
assert.deepEqual(readAppearance({}), {
  mode: "dark", color_theme: CLASSIC_THEME, accent: "", schedule_light: "07:00", schedule_dark: "19:00",
});
assert.equal(readAppearance({ mode: "system" })!.mode, "system");
assert.equal(readAppearance({ mode: "sepia" })!.mode, "dark");
assert.equal(readAppearance({ color_theme: "nord" })!.color_theme, "nord");
assert.equal(readAppearance({ color_theme: "nope" })!.color_theme, CLASSIC_THEME);
assert.equal(readAppearance({ accent: "#0969DA" })!.accent, "#0969da");
assert.equal(readAppearance({ accent: "red" })!.accent, "");
assert.equal(readAppearance({ schedule_light: "25:00" })!.schedule_light, "07:00");

// resolveIsDark
const at = (h: number, m = 0) => new Date(2026, 0, 1, h, m);
assert.equal(resolveIsDark(look({ mode: "dark" }), false), true);
assert.equal(resolveIsDark(look({ mode: "light" }), true), false);
assert.equal(resolveIsDark(look({ mode: "system" }), true), true);
assert.equal(resolveIsDark(look({ mode: "scheduled" }), false, at(12)), false, "light from 07:00");
assert.equal(resolveIsDark(look({ mode: "scheduled" }), false, at(19)), true, "dark from 19:00");
assert.equal(resolveIsDark(look({ mode: "scheduled" }), false, at(6, 59)), true);
assert.equal(
  resolveIsDark(look({ mode: "scheduled", schedule_light: "20:00", schedule_dark: "08:00" }), false, at(23)),
  false,
  "light across midnight",
);
assert.equal(
  resolveIsDark(look({ mode: "scheduled", schedule_light: "20:00", schedule_dark: "08:00" }), false, at(12)),
  true,
);

// effectivePreset: the counterpart when the mode shows the other side
assert.equal(effectivePreset(CLASSIC_THEME, true), null);
assert.equal(effectivePreset("github-dark", true)!.id, "github-dark");
assert.equal(effectivePreset("github-dark", false)!.id, "github-light");

// hexToHslTriplet
assert.equal(hexToHslTriplet("#ffffff"), "0 0% 100%");
assert.equal(hexToHslTriplet("#000000"), "0 0% 0%");
assert.equal(hexToHslTriplet("#ff0000"), "0 100% 50%");

// themeVariables: classic sets nothing; an accent sets only its own; a theme sets the palette
assert.deepEqual(themeVariables(look({}), true), {});
const accentOnly = themeVariables(look({ accent: "#0969da" }), true);
assert.deepEqual(Object.keys(accentOnly).sort(), [
  "--primary", "--primary-foreground", "--ring", "--sidebar-primary", "--sidebar-primary-foreground", "--sidebar-ring",
]);
const nord = themeVariables(look({ color_theme: "nord" }), true);
assert.ok(nord["--background"] && nord["--primary"] && nord["--sidebar-background"]);

// updated_at: kept when stored, absent otherwise; sameLook ignores it; chosenNow stamps now
assert.equal(readAppearance({ mode: "light", updated_at: 1700000000000 })!.updated_at, 1700000000000);
assert.equal("updated_at" in readAppearance({ mode: "light" })!, false);
assert.equal(readAppearance({ mode: "light", updated_at: "x" })!.updated_at, undefined);
assert.ok(sameLook(look({ mode: "light", updated_at: 1 }), look({ mode: "light", updated_at: 2 })));
assert.ok(!sameLook(look({ mode: "light" }), look({ mode: "dark" })));
const before = Date.now();
assert.ok(chosenNow(look({}))!.updated_at! >= before);

console.log("appearance.test: ok");
