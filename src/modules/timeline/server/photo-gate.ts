import "server-only";

/**
 * How much photo work one server takes on at once. A photo under the size
 * limit can still open to 160 MB of pixels, and the same server answers
 * guests, so decoding is done a few at a time and the rest wait their turn.
 */
export function createPhotoGate(limits: Readonly<{ perOwner: number; atOnce: number; decoding: number }>) {
  const uploads = new Map<string, number>();
  let total = 0;
  let decoding = 0;
  const waiting: (() => void)[] = [];

  return {
    /** Take a place for one upload, or null when there is none. Call what it returns once, when the upload is over. */
    enter(ownerId: string): (() => void) | null {
      const mine = uploads.get(ownerId) ?? 0;
      if (mine >= limits.perOwner || total >= limits.atOnce) return null;
      uploads.set(ownerId, mine + 1);
      total += 1;
      return () => {
        const left = (uploads.get(ownerId) ?? 1) - 1;
        if (left > 0) uploads.set(ownerId, left);
        else uploads.delete(ownerId);
        total -= 1;
      };
    },
    /** Run the part that opens the picture, once there is room for it. */
    async decode<T>(work: () => Promise<T>): Promise<T> {
      // A finished one hands its place straight on, so nothing can slip in between.
      if (decoding >= limits.decoding) await new Promise<void>((resolve) => waiting.push(resolve));
      else decoding += 1;
      try {
        return await work();
      } finally {
        const next = waiting.shift();
        if (next) next();
        else decoding -= 1;
      }
    },
  };
}

export const photoGate = createPhotoGate({ perOwner: 3, atOnce: 12, decoding: 2 });
