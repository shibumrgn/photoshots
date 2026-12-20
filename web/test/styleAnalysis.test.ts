import assert from "node:assert/strict";
import test from "node:test";
import { analyzePixels, combineAnalyses } from "../src/components/styles/styleAnalysis";

test("analyzes light, color and contrast from visible pixels", () => {
  const analysis = analyzePixels(new Uint8ClampedArray([
    0, 0, 0, 255,
    255, 255, 255, 255,
    240, 120, 40, 255,
    0, 255, 0, 0,
  ]));
  assert.equal(analysis.brightness, 52);
  assert.equal(analysis.shadows, 33);
  assert.equal(analysis.highlights, 33);
  assert.ok(analysis.warmth > 50);
  assert.equal(analysis.palette.length, 5);
  assert.ok(analysis.palette.every((color) => /^#[0-9a-f]{6}$/.test(color)));
});

test("rejects an image without visible pixels", () => {
  assert.throws(() => analyzePixels(new Uint8ClampedArray([0, 0, 0, 0])), /no visible pixels/);
});

test("combines the measurements of multiple references", () => {
  const dark = analyzePixels(new Uint8ClampedArray([0, 0, 0, 255]));
  const light = analyzePixels(new Uint8ClampedArray([255, 255, 255, 255]));
  const combined = combineAnalyses([dark, light]);
  assert.equal(combined.brightness, 50);
  assert.equal(combined.palette.length, 5);
});
