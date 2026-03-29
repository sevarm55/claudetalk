// Viseme morph target names used by Ready Player Me avatars
export const VISEME_NAMES = [
  "viseme_sil", // silence
  "viseme_PP",  // p, b, m
  "viseme_FF",  // f, v
  "viseme_TH",  // th
  "viseme_DD",  // t, d
  "viseme_kk",  // k, g
  "viseme_CH",  // ch, j, sh
  "viseme_SS",  // s, z
  "viseme_nn",  // n, l
  "viseme_RR",  // r
  "viseme_aa",  // a
  "viseme_E",   // e
  "viseme_I",   // i
  "viseme_O",   // o
  "viseme_U",   // u
] as const;

export type VisemeName = (typeof VISEME_NAMES)[number];

// Maps audio amplitude to mouth openness with viseme cycling
export class LipSyncController {
  private currentViseme: number = 0;
  private targetInfluences: Map<string, number> = new Map();
  private currentInfluences: Map<string, number> = new Map();
  private smoothing = 0.15;
  private time = 0;

  constructor() {
    VISEME_NAMES.forEach((name) => {
      this.targetInfluences.set(name, 0);
      this.currentInfluences.set(name, 0);
    });
  }

  // Update lip-sync based on audio amplitude (0-1)
  update(amplitude: number, deltaTime: number): Map<string, number> {
    this.time += deltaTime;

    // Reset all targets
    VISEME_NAMES.forEach((name) => this.targetInfluences.set(name, 0));

    if (amplitude > 0.01) {
      // Cycle through vowel visemes based on time for natural look
      const speed = 8 + amplitude * 4;
      const phase = this.time * speed;

      // Primary mouth open based on amplitude
      const mouthOpen = Math.min(amplitude * 2.5, 1);

      // Cycle between vowel visemes
      const vowels: VisemeName[] = ["viseme_aa", "viseme_O", "viseme_E", "viseme_I", "viseme_U"];
      const idx = Math.floor((phase % vowels.length + vowels.length) % vowels.length);
      const nextIdx = (idx + 1) % vowels.length;
      const blend = (phase % 1 + 1) % 1;

      this.targetInfluences.set(vowels[idx], mouthOpen * (1 - blend));
      this.targetInfluences.set(vowels[nextIdx], mouthOpen * blend);

      // Add some consonant movement
      if (Math.sin(phase * 1.7) > 0.5) {
        const consonants: VisemeName[] = ["viseme_PP", "viseme_FF", "viseme_DD", "viseme_SS"];
        const cIdx = Math.floor((phase * 0.5) % consonants.length);
        this.targetInfluences.set(consonants[cIdx], mouthOpen * 0.3);
      }
    }

    // Smooth interpolation
    VISEME_NAMES.forEach((name) => {
      const current = this.currentInfluences.get(name) || 0;
      const target = this.targetInfluences.get(name) || 0;
      const lerped = current + (target - current) * this.smoothing;
      this.currentInfluences.set(name, lerped < 0.001 ? 0 : lerped);
    });

    return this.currentInfluences;
  }

  reset() {
    VISEME_NAMES.forEach((name) => {
      this.targetInfluences.set(name, 0);
      this.currentInfluences.set(name, 0);
    });
    this.time = 0;
  }
}
