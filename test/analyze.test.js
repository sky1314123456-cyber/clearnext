import test from "node:test";
import assert from "node:assert/strict";
import { analyzeDocument } from "../src/analyze.js";

const validInput = {
  fileName: "notice.png",
  mimeType: "image/png",
  dataUrl: "data:image/png;base64,aGVsbG8=",
  language: "zh"
};

test("returns a complete demo analysis without an API key", async () => {
  const result = await analyzeDocument(validInput);
  assert.equal(result.demo, true);
  assert.ok(result.summary);
  assert.ok(result.actions.length > 0);
  assert.ok(result.actions[0].evidence);
});

test("supports English demo output", async () => {
  const result = await analyzeDocument({ ...validInput, language: "en" });
  assert.match(result.summary, /document/i);
});

test("rejects unsupported file types", async () => {
  await assert.rejects(
    () => analyzeDocument({ ...validInput, mimeType: "text/plain", dataUrl: "data:text/plain;base64,aGk=" }),
    /PDF, PNG, JPG, or WebP/
  );
});
