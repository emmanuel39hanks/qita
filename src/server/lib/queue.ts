import { AppError } from "../http/errors";

/** Runs heavy jobs one at a time. When too many are waiting, new ones are refused instead of slowing everybody down. */
export class Queue {
  private last: Promise<unknown> = Promise.resolve();
  private waiting = 0;
  constructor(
    private maxWaiting: number,
    private maxMs = 30_000,
  ) {}

  run<T>(job: () => Promise<T>): Promise<T> {
    if (this.waiting >= this.maxWaiting)
      throw AppError.unavailable("Many people are creating reports right now. Try again in a minute.");
    this.waiting++;
    const result = this.last
      .then(() => this.inTime(job()))
      .finally(() => {
        this.waiting--;
      });
    this.last = result.catch(() => {});
    return result;
  }

  /** One job that never ends must not block all the later ones. */
  private inTime<T>(job: Promise<T>): Promise<T> {
    return new Promise((done, fail) => {
      const timer = setTimeout(
        () => fail(AppError.unavailable("That report took too long. Try again in a minute.")),
        this.maxMs,
      );
      job.then(done, fail).finally(() => clearTimeout(timer));
    });
  }
}
