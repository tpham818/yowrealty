// @vitest-environment node

import { describe, expect, it } from "vitest";

import { formatDuration } from "@/lib/format/duration";

import {
  buildVideoStorageKey,
  MAX_VIDEO_DURATION_SECONDS,
  MAX_VIDEO_OUTPUT_BYTES,
  parseVideoProbe,
  validateVideoOutput,
  validateVideoSource,
} from "./video-processing";

const PROBE_OUTPUT = JSON.stringify({
  streams: [
    {
      codec_type: "video",
      codec_name: "h264",
      width: 1920,
      height: 1080,
      duration: "42.5",
    },
    { codec_type: "audio", codec_name: "aac" },
  ],
  format: { duration: "42.5", size: "12000000" },
});

describe("buildVideoStorageKey", () => {
  it("is content-addressed and always 720p MP4", () => {
    expect(buildVideoStorageKey("abc123")).toBe("videos/abc123-720.mp4");
  });
});

describe("parseVideoProbe", () => {
  it("reads duration, dimensions and the audio flag", () => {
    expect(parseVideoProbe(PROBE_OUTPUT)).toEqual({
      durationSeconds: 42.5,
      width: 1920,
      height: 1080,
      videoCodec: "h264",
      hasAudio: true,
    });
  });

  it("returns null for invalid JSON or a missing video stream", () => {
    expect(parseVideoProbe("not json")).toBeNull();
    expect(
      parseVideoProbe(JSON.stringify({ streams: [{ codec_type: "audio" }] })),
    ).toBeNull();
  });
});

describe("validateVideoSource", () => {
  const probe = {
    durationSeconds: 30,
    width: 1920,
    height: 1080,
    videoCodec: "h264",
    hasAudio: true,
  };

  it("accepts a normal source", () => {
    expect(validateVideoSource(probe, 10 * 1024 * 1024)).toBeNull();
  });

  it("rejects sources longer than 5 minutes", () => {
    expect(
      validateVideoSource(
        { ...probe, durationSeconds: MAX_VIDEO_DURATION_SECONDS + 1 },
        1024,
      )?.code,
    ).toBe("duration");
  });

  it("rejects sources larger than 500 MB", () => {
    expect(validateVideoSource(probe, 501 * 1024 * 1024)?.code).toBe(
      "source-size",
    );
  });
});

describe("validateVideoOutput", () => {
  const probe = {
    durationSeconds: 30,
    width: 1280,
    height: 720,
    videoCodec: "h264",
    hasAudio: true,
  };

  it("accepts 1280x720 output under 80 MB", () => {
    expect(validateVideoOutput(probe, 79 * 1024 * 1024)).toBeNull();
  });

  it("rejects larger output and non-720p dimensions", () => {
    expect(
      validateVideoOutput(probe, MAX_VIDEO_OUTPUT_BYTES + 1)?.code,
    ).toBe("output-size");
    expect(
      validateVideoOutput({ ...probe, height: 1080 }, 1024)?.code,
    ).toBe("dimensions");
  });
});

describe("formatDuration", () => {
  it("formats whole seconds as m:ss", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(83)).toBe("1:23");
  });
});
