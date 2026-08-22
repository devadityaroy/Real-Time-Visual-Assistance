// ttsQueue.js — pure priority-queue logic for spoken output. The actual
// speechSynthesis calls live in the tts wrapper; this file only decides ORDER and
// whether an incoming utterance should barge in on what's currently playing.
//
// Contract:
//  - Higher numeric priority speaks first (CRITICAL=3 … LOW=0).
//  - FIFO within a priority level (stable), so hazard callouts stay in order.
//  - A strictly-higher-priority utterance interrupts the current one — that's how a
//    critical hazard cuts off a rambling scene description.
//  - When something critical arrives we can flush queued chatter below it.

export function createQueue() {
  return { items: [] };
}

/** Insert keeping priority-desc order, stable within equal priority. */
export function enqueue(queue, item) {
  let i = queue.items.findIndex((q) => q.priority < item.priority);
  if (i === -1) i = queue.items.length;
  queue.items.splice(i, 0, item);
  return queue;
}

export function dequeue(queue) {
  return queue.items.shift() || null;
}

export function peek(queue) {
  return queue.items[0] || null;
}

export function size(queue) {
  return queue.items.length;
}

/** Should an incoming utterance interrupt one currently playing? */
export function shouldInterrupt(currentPriority, incomingPriority) {
  return incomingPriority > currentPriority;
}

/** Remove queued items strictly below `minPriority`; return how many were dropped. */
export function dropBelow(queue, minPriority) {
  const before = queue.items.length;
  queue.items = queue.items.filter((q) => q.priority >= minPriority);
  return before - queue.items.length;
}

export function clear(queue) {
  const n = queue.items.length;
  queue.items = [];
  return n;
}
