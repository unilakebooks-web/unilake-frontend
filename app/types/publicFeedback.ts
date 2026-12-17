export interface SubmitFeedbackPayload {
  name: string;
  message: string;
  /** Milliseconds the form had been open; the server drops posts sent faster than a person can type. */
  formAgeMs?: number;
}
