/** Hold remote ICE candidates until the remote description is set. */

export class CandidateBuffer<T> {
  private ready = false;
  private pending: T[] = [];

  push(item: T): T | null {
    if (!this.ready) {
      this.pending.push(item);
      return null;
    }
    return item;
  }

  /** Mark the remote description ready and return every candidate that was waiting. */
  flush(): T[] {
    this.ready = true;
    const queued = this.pending;
    this.pending = [];
    return queued;
  }

  reset(): void {
    this.ready = false;
    this.pending = [];
  }
}
