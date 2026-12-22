import type { TransactionRunner } from "../../src/repositories/transaction";

/** In-memory Unit-of-Work runner for unit tests: invokes `fn(repos)` directly without a DB. */
export function fakeTransactionRunner<R>(repos: R): TransactionRunner<R> {
  return {
    run: (fn) => fn(repos),
  };
}
