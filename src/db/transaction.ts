import type { TransactionRunner } from "../repositories/transaction.js";
import type { Db } from "./client.js";

/** Creates a `TransactionRunner` backed by `db.transaction`, binding `tx` to scoped repos. */
export function createTransactionRunner<R>(db: Db, bind: (tx: Db) => R): TransactionRunner<R> {
  return {
    run: (fn) => db.transaction((tx) => fn(bind(tx))),
  };
}
