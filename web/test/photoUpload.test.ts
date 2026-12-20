import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedPhotoFile } from "../src/core/formats/photoUpload";
import { isPhotoSignature } from "../src/core/formats/photoSignature";

test("accepts photo and camera RAW uploads", () => {
  assert.equal(isAllowedPhotoFile({ fileName: "portrait.jpg", contentType: "image/jpeg" }), true);
  assert.equal(isAllowedPhotoFile({ fileName: "camera.CR3", contentType: "application/octet-stream" }), true);
  assert.equal(isAllowedPhotoFile({ fileName: "scan.tiff", contentType: "image/tiff" }), true);
  assert.equal(isAllowedPhotoFile({ fileName: "scan.heic", contentType: "" }), false);
});

test("rejects audio and video even when renamed as photos", () => {
  assert.equal(isAllowedPhotoFile({ fileName: "movie.jpg", contentType: "video/mp4" }), false);
  assert.equal(isAllowedPhotoFile({ fileName: "recording.dng", contentType: "audio/mpeg" }), false);
  assert.equal(isAllowedPhotoFile({ fileName: "movie.mp4", contentType: "image/jpeg" }), false);
});

test("rejects graphics and animated images outside the photo formats", () => {
  assert.equal(isAllowedPhotoFile({ fileName: "icon.svg", contentType: "image/svg+xml" }), false);
  assert.equal(isAllowedPhotoFile({ fileName: "animation.gif", contentType: "image/gif" }), false);
});

test("checks uploaded bytes so renamed video and audio cannot pass", () => {
  const mp4 = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109]);
  const mp3 = new Uint8Array([73, 68, 51, 4, 0, 0]);
  const jpg = new Uint8Array([255, 216, 255, 224]);
  assert.equal(isPhotoSignature("holiday.jpg", mp4), false);
  assert.equal(isPhotoSignature("holiday.arw", mp3), false);
  assert.equal(isPhotoSignature("holiday.jpg", jpg), true);
  assert.equal(isPhotoSignature("holiday.png", jpg), false);
});
