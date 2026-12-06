import type { Season } from "../rules/types.ts";

/** Background music: one looping track per season, off until the first tap (browsers require a gesture), mute remembered. */
const KEY = "warmth.music";

/** The loop for a season, made by scripts/make-music.py. */
export function trackFor(season: Season): string {
  return `music_${season}.mp3`;
}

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

  /** Switch to another loop (a new season). Keeps playing if music was playing. */
  setTrack(url: string): void {
    if (this.audio.src.endsWith(url)) return;
    const playing = this.started && !this.audio.paused;
    this.audio.src = url;
    if (playing) void this.audio.play().catch(() => (this.started = false));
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
