import { spawnSync } from "node:child_process";
import { readFile, stat } from "node:fs/promises";

/**
 * Offline video processing for listing videos (YOW-0024).
 *
 * `ffmpeg`/`ffprobe` are required only on the import/processing machine, never
 * in the Vercel runtime. This module deliberately has no `server-only` guard so
 * an offline import script can use it from a CLI.
 *
 * The output is a single 720p H.264 MP4 with faststart, plus a poster frame
 * that goes through the existing sharp pipeline. The raw source is never
 * uploaded to R2.
 */

export const MAX_VIDEO_SOURCE_BYTES = 500 * 1024 * 1024;
export const MAX_VIDEO_OUTPUT_BYTES = 80 * 1024 * 1024;
export const MAX_VIDEO_DURATION_SECONDS = 5 * 60;
export const MAX_VIDEO_WIDTH = 1280;
export const MAX_VIDEO_HEIGHT = 720;
export const VIDEO_CRF = 23;
export const VIDEO_MAXRATE = "1.8M";
export const VIDEO_BUFSIZE = "3.6M";
export const VIDEO_AUDIO_BITRATE = "128k";

export const VIDEO_KEY_PREFIX = "videos/";

/** Content-addressed public key; the listing slug is deliberately absent. */
export function buildVideoStorageKey(hash: string): string {
  return `${VIDEO_KEY_PREFIX}${hash}-720.mp4`;
}

export interface VideoProbe {
  durationSeconds: number;
  width: number;
  height: number;
  videoCodec: string | null;
  hasAudio: boolean;
}

interface FfprobeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  duration?: string;
}

interface FfprobeOutput {
  streams?: FfprobeStream[];
  format?: { duration?: string; size?: string };
}

/**
 * Read duration and the first video stream from `ffprobe -of json` output.
 * Invalid JSON or a missing video stream returns `null`.
 */
export function parseVideoProbe(output: string): VideoProbe | null {
  let parsed: FfprobeOutput;

  try {
    parsed = JSON.parse(output) as FfprobeOutput;
  } catch {
    return null;
  }

  const video = parsed.streams?.find(
    (stream) => stream.codec_type === "video",
  );
  const duration = Number(parsed.format?.duration ?? video?.duration ?? 0);

  if (!video?.width || !video.height || !Number.isFinite(duration)) {
    return null;
  }

  return {
    durationSeconds: duration,
    width: video.width,
    height: video.height,
    videoCodec: video.codec_name ?? null,
    hasAudio: Boolean(
      parsed.streams?.some((stream) => stream.codec_type === "audio"),
    ),
  };
}

export type VideoValidationCode =
  | "duration"
  | "source-size"
  | "output-size"
  | "dimensions";

/** Human-readable validation failure for a source or transcoded file. */
export interface VideoValidationFailure {
  code: VideoValidationCode;
  message: string;
}

export function validateVideoSource(
  probe: VideoProbe,
  sizeBytes: number,
): VideoValidationFailure | null {
  if (sizeBytes <= 0 || sizeBytes > MAX_VIDEO_SOURCE_BYTES) {
    return {
      code: "source-size",
      message: "Source video must be 500 MB or smaller.",
    };
  }

  if (
    !Number.isFinite(probe.durationSeconds) ||
    probe.durationSeconds <= 0 ||
    probe.durationSeconds > MAX_VIDEO_DURATION_SECONDS
  ) {
    return {
      code: "duration",
      message: "Video must be 5 minutes or shorter.",
    };
  }

  if (probe.width <= 0 || probe.height <= 0) {
    return {
      code: "dimensions",
      message: "Video has no usable dimensions.",
    };
  }

  return null;
}

export function validateVideoOutput(
  probe: VideoProbe,
  sizeBytes: number,
): VideoValidationFailure | null {
  if (sizeBytes <= 0 || sizeBytes > MAX_VIDEO_OUTPUT_BYTES) {
    return {
      code: "output-size",
      message: "Compressed video must be 80 MB or smaller.",
    };
  }

  if (
    probe.durationSeconds <= 0 ||
    probe.durationSeconds > MAX_VIDEO_DURATION_SECONDS + 0.5
  ) {
    return {
      code: "duration",
      message: "Compressed video must be 5 minutes or shorter.",
    };
  }

  if (probe.width > MAX_VIDEO_WIDTH || probe.height > MAX_VIDEO_HEIGHT) {
    return {
      code: "dimensions",
      message: "Compressed video must be at most 1280x720.",
    };
  }

  return null;
}

function run(
  command: string,
  args: readonly string[],
): { stdout: string; stderr: string } {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });

  if (result.error) {
    throw new Error(
      `${command} could not run. Install ffmpeg (which includes ffprobe).`,
    );
  }

  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim().split("\n");
    const lastLine = detail.at(-1) ?? "unknown error";

    throw new Error(`${command} failed: ${lastLine}`);
  }

  return { stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

/** True when both `ffmpeg` and `ffprobe` are callable. */
export function isVideoProcessingAvailable(): boolean {
  for (const command of ["ffmpeg", "ffprobe"]) {
    const result = spawnSync(command, ["-version"], {
      stdio: "ignore",
    });

    if (result.error || result.status !== 0) {
      return false;
    }
  }

  return true;
}

export async function probeVideoFile(filePath: string): Promise<VideoProbe> {
  const { stdout } = run("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration,size",
    "-show_entries",
    "stream=codec_type,codec_name,width,height,duration",
    "-of",
    "json",
    filePath,
  ]);
  const probe = parseVideoProbe(stdout);

  if (!probe) {
    throw new Error("The file is not a readable video.");
  }

  return probe;
}

export interface TranscodeOptions {
  /** Extract the poster at this point; defaults to one second. */
  posterAtSeconds?: number;
}

/**
 * Transcode one source file to the launch spec.
 *
 * Scaling never enlarges (`force_original_aspect_ratio=decrease`) and rounds
 * to even dimensions for yuv420p. Metadata is stripped so device/location data
 * never reaches the public bucket.
 */
export async function transcodeVideo(
  inputPath: string,
  outputPath: string,
): Promise<void> {
  run("ffmpeg", [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    inputPath,
    "-map",
    "0:v:0",
    "-map",
    "0:a?",
    "-vf",
    "scale=w='min(1280,iw)':h='min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps='min(30,source_fps)'",
    "-c:v",
    "libx264",
    "-profile:v",
    "high",
    "-level",
    "4.0",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    String(VIDEO_CRF),
    "-maxrate",
    VIDEO_MAXRATE,
    "-bufsize",
    VIDEO_BUFSIZE,
    "-preset",
    "medium",
    "-c:a",
    "aac",
    "-b:a",
    VIDEO_AUDIO_BITRATE,
    "-ac",
    "2",
    "-movflags",
    "+faststart",
    "-map_metadata",
    "-1",
    "-map_chapters",
    "-1",
    outputPath,
  ]);
}

/** Extract a single JPEG frame for the existing sharp image pipeline. */
export async function extractVideoPoster(
  inputPath: string,
  outputPath: string,
  options: TranscodeOptions = {},
): Promise<void> {
  const requested = options.posterAtSeconds ?? 1;
  const probe = await probeVideoFile(inputPath);
  const at = Math.max(
    0,
    Math.min(requested, Math.max(0, probe.durationSeconds - 0.1)),
  );

  run("ffmpeg", [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-ss",
    at.toFixed(2),
    "-i",
    inputPath,
    "-frames:v",
    "1",
    "-q:v",
    "2",
    "-map_metadata",
    "-1",
    outputPath,
  ]);
}

export async function fileSize(filePath: string): Promise<number> {
  return (await stat(filePath)).size;
}

export async function readFileBytes(filePath: string): Promise<Uint8Array> {
  return new Uint8Array(await readFile(filePath));
}
