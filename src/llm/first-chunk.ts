import { LlmUnavailableError } from "../services/errors.js";

/** The subset of the AI SDK `fullStream` part this module reads. */
export interface StreamPart {
  type: string;
  text?: string;
  error?: unknown;
}

export interface FirstChunkHooks {
  /** Runs when the stream ends normally. */
  onDone?: () => void;
  /** Runs with the provider error, before or after the first chunk. */
  onError?: (error: unknown) => void;
}

/**
 * `streamText` reports provider failures inside the stream, not as a throw. This waits for the
 * first text delta (or an error part) so the caller can fail before it answers the client.
 * The returned stream starts with the buffered first chunk.
 */
export async function firstChunk(
  parts: AsyncIterable<StreamPart>,
  hooks: FirstChunkHooks = {},
): Promise<ReadableStream<string>> {
  const iterator = parts[Symbol.asyncIterator]();
  const fail = (error: unknown): LlmUnavailableError => {
    hooks.onError?.(error);
    return new LlmUnavailableError(undefined, { cause: error });
  };

  let first: string | undefined;
  while (first === undefined) {
    let step: IteratorResult<StreamPart>;
    try {
      step = await iterator.next();
    } catch (error) {
      throw fail(error);
    }
    if (step.done) throw fail(new Error("stream ended before the first text chunk"));
    if (step.value.type === "error") throw fail(step.value.error);
    if (step.value.type === "text-delta" && step.value.text) first = step.value.text;
  }

  return new ReadableStream<string>({
    start(controller) {
      controller.enqueue(first);
    },
    async pull(controller) {
      for (;;) {
        let step: IteratorResult<StreamPart>;
        try {
          step = await iterator.next();
        } catch (error) {
          controller.error(fail(error));
          return;
        }
        if (step.done) {
          controller.close();
          hooks.onDone?.();
          return;
        }
        if (step.value.type === "error") {
          controller.error(fail(step.value.error));
          return;
        }
        if (step.value.type === "text-delta" && step.value.text) {
          controller.enqueue(step.value.text);
          return;
        }
      }
    },
    async cancel() {
      await iterator.return?.();
    },
  });
}
