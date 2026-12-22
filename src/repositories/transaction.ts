/** Explicit Unit-of-Work boundary owned by services so repositories never open transactions. */
export interface TransactionRunner<R> {
  run<T>(fn: (repos: R) => Promise<T>): Promise<T>;
}
