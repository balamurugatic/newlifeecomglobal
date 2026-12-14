export type SubmissionState = { current: boolean };

/** Synchronously claims a submit action so a second click cannot start another request. */
export function tryStartSubmission(state: SubmissionState): boolean {
  if (state.current) return false;
  state.current = true;
  return true;
}

export function finishSubmission(state: SubmissionState): void {
  state.current = false;
}
