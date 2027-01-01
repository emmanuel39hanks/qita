/** An error whose message is safe and useful to show to the person. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
  static badRequest = (m: string) => new AppError(400, m);
  static notFound = (m: string) => new AppError(404, m);
  static tooLarge = (m: string) => new AppError(413, m);
  static unusable = (m: string) => new AppError(422, m);
  static tooMany = (m: string) => new AppError(429, m);
  static unavailable = (m: string) => new AppError(503, m);
}
