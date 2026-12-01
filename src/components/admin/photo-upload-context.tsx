"use client";

import { createContext, useContext } from "react";

/**
 * Tracks in-flight photo uploads so the listing form can defer its submit
 * until the newest image has been processed and included in the payload.
 */
export interface PhotoUploadTracker {
  begin: () => void;
  end: () => void;
  /** Mark the form dirty for programmatic changes (uploads, reorder, delete). */
  markDirty: () => void;
}

const PhotoUploadContext = createContext<PhotoUploadTracker | null>(null);

export const PhotoUploadProvider = PhotoUploadContext.Provider;

export function usePhotoUploads(): PhotoUploadTracker | null {
  return useContext(PhotoUploadContext);
}
