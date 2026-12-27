// Shared AudioContext & single-owner playback coordinator so interactive micro-labs
// and A/B audio players never talk over each other.

type StopCallback = () => void;

class AudioCoordinator {
  private ctx: AudioContext | null = null;
  private activeOwnerId: string | null = null;
  private activeStopCb: StopCallback | null = null;

  getContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  claim(ownerId: string, onStop: StopCallback) {
    if (this.activeOwnerId && this.activeOwnerId !== ownerId && this.activeStopCb) {
      const prevStop = this.activeStopCb;
      this.activeOwnerId = null;
      this.activeStopCb = null;
      prevStop();
    }
    this.activeOwnerId = ownerId;
    this.activeStopCb = onStop;
  }

  release(ownerId: string) {
    if (this.activeOwnerId === ownerId) {
      this.activeOwnerId = null;
      this.activeStopCb = null;
    }
  }

  stopAll() {
    if (this.activeStopCb) {
      const cb = this.activeStopCb;
      this.activeOwnerId = null;
      this.activeStopCb = null;
      cb();
    }
  }
}

export const audioCoordinator = new AudioCoordinator();
