/**
 * Text to show for whatever a Tauri command rejected with: the backend sends
 * `{ kind, message }` (AppError), Tauri itself sends plain strings (e.g. when
 * the arguments can't be deserialised).
 */
export const getErrorMessage = (error: unknown): string => {
  if (typeof error === 'string' && error) return error;

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const { message } = error as { message: unknown };
    if (typeof message === 'string' && message) return message;
  }

  return 'Something went wrong. Please try again.';
};
