/** Shared state shapes for admin forms (client-safe). */

export interface AdminFormState {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: Record<string, string>;
  /** Localized publish blockers, when present. */
  problems?: string[];
  /** Latest version after a successful write; the editor posts it back. */
  version?: number;
}

export const ADMIN_FORM_IDLE: AdminFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};
