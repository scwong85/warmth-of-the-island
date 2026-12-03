/** Background music: one looping track, off until the first tap (browsers require a gesture), mute remembered. */
const KEY = "warmth.music";

export class Music {
  private audio: HTMLAudioElement;
  private wanted: boolean;
  private started = false;

  constructor(url: string, volume = 0.35) {
    this.audio = new Audio(url);
    this.audio.loop = true;
    this.audio.volume = volume;
    this.audio.preload = "auto";
    this.wanted = Music.stored() !== "off";
  }

  private static stored(): string | null {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  }

  setVolume(v: number): void {
    this.audio.volume = Math.max(0, Math.min(1, v));
  }

  get on(): boolean {
    return this.wanted;
  }

  /** Call from any user gesture. Starts playback if the player wants music. */
  unlock(): void {
    if (this.started || !this.wanted) return;
    this.started = true;
    void this.audio.play().catch(() => {
      this.started = false; // still blocked; try again on the next gesture
    });
  }

  toggle(): boolean {
    this.wanted = !this.wanted;
    try {
      localStorage.setItem(KEY, this.wanted ? "on" : "off");
    } catch {
      /* ignore */
    }
    if (this.wanted) {
      this.started = false;
      this.unlock();
    } else {
      this.audio.pause();
      this.started = false;
    }
    return this.wanted;
  }
}
