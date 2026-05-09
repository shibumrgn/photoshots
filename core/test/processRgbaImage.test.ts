import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_PHOTO_CONFIG,
  isLikelyArwFile,
  isLikelyHeicFile,
  isUnsupportedRawFile,
  processRgbaImage,
} from "../src/index.js";

test("returns a copy for default no-op config", () => {
  const source = new Uint8ClampedArray([10, 20, 30, 255]);
  const result = processRgbaImage({
    data: source,
    width: 1,
    height: 1,
    config: DEFAULT_PHOTO_CONFIG,
  });

  assert.deepEqual([...result.data], [...source]);
  assert.notEqual(result.data, source);
  assert.equal(result.width, 1);
  assert.equal(result.height, 1);
});

test("applies RGB channel adjustments with clamping", () => {
  const result = processRgbaImage({
    data: new Uint8ClampedArray([250, 4, 120, 255]),
    width: 1,
    height: 1,
    config: {
      red: 20,
      green: -10,
      blue: 5,
    },
  });

  assert.deepEqual([...result.data], [255, 0, 125, 255]);
});

test("rotates image dimensions and pixels clockwise", () => {
  const result = processRgbaImage({
    data: new Uint8ClampedArray([
      10, 0, 0, 255,
      20, 0, 0, 255,
      30, 0, 0, 255,
      40, 0, 0, 255,
      50, 0, 0, 255,
      60, 0, 0, 255,
    ]),
    width: 3,
    height: 2,
    config: {
      rotate: 90,
    },
  });

  assert.equal(result.width, 2);
  assert.equal(result.height, 3);
  assert.deepEqual(
    Array.from(result.data).filter((_, index) => index % 4 === 0),
    [40, 10, 50, 20, 60, 30]
  );
});

test("haze and yellow balance alter color output", () => {
  const result = processRgbaImage({
    data: new Uint8ClampedArray([180, 170, 80, 255]),
    width: 1,
    height: 1,
    config: {
      haze: 50,
      yellowBalance: 40,
    },
  });

  assert.notDeepEqual([...result.data], [180, 170, 80, 255]);
  assert.equal(result.data[3], 255);
});

test("positive saturation increases channel separation", () => {
  const source = new Uint8ClampedArray([120, 100, 90, 255]);
  const result = processRgbaImage({
    data: source,
    width: 1,
    height: 1,
    config: {
      saturation: 50,
    },
  });

  assert.ok(channelRange(result.data) > channelRange(source));
});

test("negative saturation moves colors toward grayscale", () => {
  const source = new Uint8ClampedArray([180, 80, 40, 255]);
  const result = processRgbaImage({
    data: source,
    width: 1,
    height: 1,
    config: {
      saturation: -50,
    },
  });

  assert.ok(channelRange(result.data) < channelRange(source));
});

test("color intensity boosts muted colors more than saturated colors", () => {
  const muted = new Uint8ClampedArray([125, 115, 105, 255]);
  const saturated = new Uint8ClampedArray([220, 40, 30, 255]);
  const mutedResult = processRgbaImage({
    data: muted,
    width: 1,
    height: 1,
    config: {
      colorIntensity: 80,
    },
  });
  const saturatedResult = processRgbaImage({
    data: saturated,
    width: 1,
    height: 1,
    config: {
      colorIntensity: 80,
    },
  });

  assert.ok(
    channelRange(mutedResult.data) - channelRange(muted) >
      channelRange(saturatedResult.data) - channelRange(saturated)
  );
});

test("color intensity is gentler on skin-like colors", () => {
  const skin = new Uint8ClampedArray([190, 125, 95, 255]);
  const nonSkin = new Uint8ClampedArray([125, 145, 170, 255]);
  const skinResult = processRgbaImage({
    data: skin,
    width: 1,
    height: 1,
    config: {
      colorIntensity: 80,
    },
  });
  const nonSkinResult = processRgbaImage({
    data: nonSkin,
    width: 1,
    height: 1,
    config: {
      colorIntensity: 80,
    },
  });

  assert.ok(
    channelRange(skinResult.data) - channelRange(skin) <
      channelRange(nonSkinResult.data) - channelRange(nonSkin)
  );
});

test("skin tone controls run safely on small images", () => {
  const result = processRgbaImage({
    data: new Uint8ClampedArray([
      190, 125, 95, 255,
      80, 80, 80, 255,
      200, 140, 110, 255,
      30, 30, 30, 255,
    ]),
    width: 2,
    height: 2,
    config: {
      skinWarmth: 10,
      skinBrightness: 5,
      skinSmoothness: 10,
      skinSoftRadius: 1,
      skinGlow: 5,
      skinGloss: 5,
    },
  });

  assert.equal(result.data.length, 16);
});

test("format helpers classify common source files", () => {
  assert.equal(isLikelyHeicFile({ name: "portrait.HEIC" }), true);
  assert.equal(isLikelyArwFile({ name: "sony.arw" }), true);
  assert.equal(isUnsupportedRawFile({ name: "nikon.nef" }), true);
  assert.equal(isUnsupportedRawFile({ name: "photo.png" }), false);
});

const channelRange = (data: Uint8ClampedArray) =>
  Math.max(data[0], data[1], data[2]) - Math.min(data[0], data[1], data[2]);
