export function ErrorMessage({ message }: { message: string }) {
  return message ? <p className="feedback feedback-error">{message}</p> : null;
}

export function SuccessMessage({ message }: { message: string }) {
  return message ? <p className="feedback feedback-success">{message}</p> : null;
}
