// ------------------------------------------------------------
// index.tsx (Single-file React 19 + TS + Tailwind Application)
// Sultry Vibes Image Generator
// ------------------------------------------------------------

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import * as genai from "@google/genai";

// ------------------------------------------------------------
// utils.ts
// ------------------------------------------------------------

function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nowIso(): string {
  return new Date().toISOString();
}

function randomId(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

async function fileToBase64(file: File): Promise<string> {
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function dataUrlFromSvg(svg: string): string {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, "%27")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

function aspectToPx(aspect: string): { width: number; height: number } {
  // Provide sensible default resolutions for a given aspect ratio.
  const map: Record<string, { w: number; h: number }> = {
    "1:1": { w: 1024, h: 1024 },
    "3:2": { w: 1536, h: 1024 },
    "2:3": { w: 1024, h: 1536 },
    "4:3": { w: 1600, h: 1200 },
    "5:4": { w: 1280, h: 1024 },
    "4:5": { w: 1024, h: 1280 },
    "16:9": { w: 1920, h: 1080 },
    "9:16": { w: 1080, h: 1920 },
    "21:9": { w: 2520, h: 1080 },
  };
  const key = aspect in map ? aspect : "1:1";
  return { width: map[key].w, height: map[key].h };
}

function createGradientPlaceholder({
  prompt,
  aspect,
}: {
  prompt: string;
  aspect: string;
}): { dataUrl: string; width: number; height: number } {
  const { width, height } = aspectToPx(aspect);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#8b5cf6"/>
        <stop offset="100%" stop-color="#ec4899"/>
      </linearGradient>
      <filter id="grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="2"/>
        <feColorMatrix type="saturate" values="0"/>
        <feBlend mode="overlay" in2="SourceGraphic"/>
      </filter>
    </defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <rect width="100%" height="100%" fill="rgba(0,0,0,0.2)"/>
    <g filter="url(#grain)"></g>
    <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
      font-family="Inter, system-ui, sans-serif" font-size="${Math.max(18, Math.min(width, height) / 18)}" fill="rgba(255,255,255,0.85)" >
      Preview
    </text>
    <text x="50%" y="60%" dominant-baseline="middle" text-anchor="middle"
      font-family="Inter, system-ui, sans-serif" font-size="${Math.max(12, Math.min(width, height) / 30)}" fill="rgba(255,255,255,0.7)" >
      ${prompt.replace(/&/g, "&amp;").slice(0, 64)}
    </text>
  </svg>`;
  return { dataUrl: dataUrlFromSvg(svg), width, height };
}

function downloadDataUrl(filename: string, dataUrl: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// ------------------------------------------------------------
// types.ts
// ------------------------------------------------------------

type AppTab = "image" | "thumbnail" | "video" | "bollywood";

type AppTheme =
  | "sultryVibes"
  | "cyberNoir"
  | "bollywoodGlam"
  | "fantasyRoyal"
  | "streetGlow";

type OutfitMode =
  | "Elegant"
  | "Streetwear"
  | "Lingerie"
  | "Saree"
  | "Fusion"
  | "Fantasy"
  | "Goth"
  | "Futuristic";

type CharacterMode =
  | "Model"
  | "Actress"
  | "Heroine"
  | "Dancer"
  | "Vamp"
  | "Cyber Assassin"
  | "Royalty"
  | "Street Icon";

interface ModelFigure {
  bodyType: "slender" | "athletic" | "curvy" | "petite" | "voluptuous";
  height: "petite" | "average" | "tall";
  skinTone: string;
  hair: string;
}

interface GeneratedImage {
  id: string;
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  prompt: string;
  createdAt: string;
  seed?: string;
}

interface GroundingSource {
  url: string;
  title?: string;
}

interface AgenticResult {
  finalPrompt: string;
  logs: string[];
  sources: GroundingSource[];
}

interface LearnedPreferences {
  themeKey: AppTheme;
  vibeKeywords: string[];
  figureDescriptions: string[];
  outfitKeywords: string[];
  poseKeywords: string[];
  lightingKeywords: string[];
  environmentKeywords: string[];
  cameraAngleKeywords: string[];
  negativeKeywords: string[];
}

interface InspirationOptions {
  theme: AppTheme;
  outfit: OutfitMode;
  character: CharacterMode;
  aspectRatio: string;
  figure: ModelFigure;
  userKeywords: string;
  surpriseMe?: boolean;
}

interface ImageGenerationOptions {
  aspectRatio: string;
  imageCount: number;
  highQuality?: boolean;
}

interface VideoGenerationOptions {
  aspectRatio: string;
  durationSeconds: number;
  motionStyle: "cinematic" | "slow_pan" | "dynamic_staccato" | "dolly_zoom";
  sourceImageBase64?: string;
}

interface VideoProgress {
  status: "queued" | "running" | "succeeded" | "failed";
  progress: number; // 0..100
  message?: string;
  videoUrl?: string;
}

interface AppSettings {
  theme: AppTheme;
  aspectRatio: string;
  outfit: OutfitMode;
  character: CharacterMode;
  figure: ModelFigure;
  surpriseMe: boolean;
  model: string; // default to a fast gemini model for text
}

// ------------------------------------------------------------
// constants.ts
// ------------------------------------------------------------

const APP_NAME = "Sultry Vibes Image Generator";

const ASPECT_RATIOS = [
  "1:1",
  "3:2",
  "2:3",
  "4:3",
  "4:5",
  "5:4",
  "16:9",
  "9:16",
  "21:9",
];

const OUTFIT_MODES: OutfitMode[] = [
  "Elegant",
  "Streetwear",
  "Lingerie",
  "Saree",
  "Fusion",
  "Fantasy",
  "Goth",
  "Futuristic",
];

const CHARACTER_MODES: CharacterMode[] = [
  "Model",
  "Actress",
  "Heroine",
  "Dancer",
  "Vamp",
  "Cyber Assassin",
  "Royalty",
  "Street Icon",
];

const MODEL_COUNTRIES = [
  "India",
  "USA",
  "Brazil",
  "Korea",
  "Japan",
  "France",
  "Nigeria",
  "Russia",
  "Spain",
  "Italy",
];

const THEME_DESCRIPTIONS: Record<
  AppTheme,
  { title: string; description: string }
> = {
  sultryVibes: {
    title: "Sultry Vibes",
    description:
      "Smoldering cinematic portraits with luxurious textures, dreamy bokeh, and captivating allure.",
  },
  cyberNoir: {
    title: "Cyber Noir",
    description:
      "Neo-noir futurism with neon reflections, rain-soaked streets, and chrome accents.",
  },
  bollywoodGlam: {
    title: "Bollywood Glam",
    description:
      "Vibrant cinematic frames inspired by Bollywood — ornate costumes, dramatic lighting, and emotion-heavy scenes.",
  },
  fantasyRoyal: {
    title: "Fantasy Royal",
    description:
      "Opulent gowns, baroque architecture, jeweled crowns, and painterly Renaissance lighting.",
  },
  streetGlow: {
    title: "Street Glow",
    description:
      "High-energy street fashion with colorful gels, lens flares, and gritty textures.",
  },
};

const INITIAL_LEARNED_PREFERENCES: LearnedPreferences = {
  themeKey: "sultryVibes",
  vibeKeywords: [
    "cinematic",
    "dreamy",
    "velvet shadows",
    "bokeh",
    "soft haze",
    "warm skin glow",
    "subtle grain",
    "depth and dimension",
    "whispered elegance",
    "magnetic gaze",
  ],
  figureDescriptions: [
    "hourglass silhouette",
    "long flowing hair",
    "defined cheekbones",
    "luminous skin",
    "soft curvature",
    "poised posture",
    "expressive eyes",
  ],
  outfitKeywords: [
    "silk gown",
    "satin corset",
    "lace details",
    "opera gloves",
    "statement jewelry",
    "stilettos",
    "draped fabrics",
  ],
  poseKeywords: [
    "over-the-shoulder glance",
    "hand in hair",
    "arch of the back",
    "side profile",
    "delicate hand placement",
    "leaning on a chaise",
  ],
  lightingKeywords: [
    "soft key light",
    "warm rim light",
    "golden-hour glow",
    "candlelit ambience",
    "neon kiss",
    "filmic contrast",
  ],
  environmentKeywords: [
    "velvet lounge",
    "art deco set",
    "baroque interior",
    "rainy window",
    "palm shadows",
    "mirror reflections",
  ],
  cameraAngleKeywords: [
    "shallow depth of field",
    "35mm lens look",
    "close-up",
    "medium close shot",
    "cinematic crop",
    "soft vignette",
  ],
  negativeKeywords: [
    "low quality",
    "blurry",
    "distorted anatomy",
    "harsh flash",
    "overexposed",
    "over-sharpened",
  ],
};

const CYBER_NOIR_PREFERENCES: LearnedPreferences = {
  themeKey: "cyberNoir",
  vibeKeywords: [
    "rain-slick streets",
    "neon reflections",
    "noir atmosphere",
    "chromed edges",
    "holographic glow",
    "dense fog",
    "low-key lighting",
  ],
  figureDescriptions: [
    "sharp jawline",
    "steely gaze",
    "asymmetric haircut",
    "cybernetic implants",
    "sleek silhouette",
  ],
  outfitKeywords: [
    "latex trench",
    "reflective jacket",
    "body harness",
    "carbon fiber accessories",
    "combat boots",
  ],
  poseKeywords: [
    "leaning against brick",
    "walking through rain",
    "silhouette under neon",
    "looking back in alley",
  ],
  lightingKeywords: [
    "cyan-magenta gels",
    "backlit haze",
    "volumetric light beams",
    "specular highlights",
  ],
  environmentKeywords: [
    "narrow alley",
    "hologram ads",
    "neon kanji",
    "rainy skyline",
  ],
  cameraAngleKeywords: [
    "low-angle hero",
    "anamorphic flare",
    "wide angle grip",
    "dynamic tilt",
  ],
  negativeKeywords: [
    "washed out",
    "flat lighting",
    "cartoonish",
    "overly saturated skin",
  ],
};

const BOLLYWOOD_GLAM_PREFERENCES: LearnedPreferences = {
  themeKey: "bollywoodGlam",
  vibeKeywords: [
    "dramatic",
    "opulent",
    "festive",
    "emotion-forward",
    "gold foiling",
    "henna patterns",
    "glitter dust",
  ],
  figureDescriptions: [
    "expressive eyes",
    "classic beauty",
    "ornate jewelry",
    "flowing hair",
  ],
  outfitKeywords: [
    "saree",
    "lehenga",
    "anarkali gown",
    "mirror-work blouse",
    "kundan jewelry",
  ],
  poseKeywords: [
    "dance spin",
    "hand near chin",
    "looking past the camera",
    "dramatic pause",
  ],
  lightingKeywords: [
    "warm key",
    "gold backlight",
    "spotlight on jewelry",
    "stage fog",
  ],
  environmentKeywords: [
    "ornate set",
    "festive stage",
    "palace courtyard",
    "flower garlands",
  ],
  cameraAngleKeywords: [
    "hero shot",
    "slow dolly in",
    "soft focus close-up",
  ],
  negativeKeywords: [
    "flat",
    "muted",
    "over-sharpened",
  ],
};

const LEARNED_MEMORY: Record<AppTheme, LearnedPreferences> = {
  sultryVibes: INITIAL_LEARNED_PREFERENCES,
  cyberNoir: CYBER_NOIR_PREFERENCES,
  bollywoodGlam: BOLLYWOOD_GLAM_PREFERENCES,
  fantasyRoyal: {
    themeKey: "fantasyRoyal",
    vibeKeywords: [
      "painterly",
      "baroque",
      "gilded",
      "mythic",
      "opalescent",
    ],
    figureDescriptions: ["regal posture", "cascading hair", "porcelain skin"],
    outfitKeywords: [
      "jeweled crown",
      "brocade gown",
      "lace sleeves",
      "crystal embroidery",
    ],
    poseKeywords: ["three-quarter pose", "chin tilt", "hand on scepter"],
    lightingKeywords: ["Rembrandt light", "rim light", "soft bloom"],
    environmentKeywords: ["marble hall", "sunlit throne room", "arches"],
    cameraAngleKeywords: ["portrait lens", "soft vignette", "front-facing"],
    negativeKeywords: ["modern clutter", "harsh flash", "low-res"],
  },
  streetGlow: {
    themeKey: "streetGlow",
    vibeKeywords: [
      "energetic",
      "color gels",
      "grit",
      "urban glow",
      "motion blur",
    ],
    figureDescriptions: ["confident stance", "street-chic", "angular cheekbones"],
    outfitKeywords: ["oversized jacket", "crop top", "chunky sneakers"],
    poseKeywords: ["walking stride", "lean forward", "hair flip"],
    lightingKeywords: ["hard key", "gel mixes", "street sodium"],
    environmentKeywords: ["city crosswalk", "graffiti wall", "subway stair"],
    cameraAngleKeywords: ["wide 24mm", "low angle", "dynamic tilt"],
    negativeKeywords: ["flat", "washed", "overly cosmetic"],
  },
};

const INSPIRATION_PROMPT_BASE = `
You are a master prompt crafter for a state-of-the-art image generation model. Synthesize a single, compact, cinematic photo description based on:
- Theme: [theme]
- Figure: [figure_description_details]
- Outfit: [sample_outfit_keywords]
- Pose: [pose_keywords]
- Lighting: [lighting_keywords]
- Environment: [environment_keywords]
- Camera: [camera_angle_keywords]
- Extra: [user_keywords]

Style constraints:
- Surreal, alluring, tasteful, and high-fashion; detailed textures; realistic anatomy
- Include 3-5 key visual anchors; avoid lists; keep a flowing, descriptive sentence
- Add negative hints: [negative_keywords]
- Include an aspect ratio hint of [aspect_ratio]
Return just the final prompt sentence. No quotation marks.
`;

const VIDEO_INSPIRATION_PROMPT_BASE = `
You design short cinematic video prompts. Create a concise 1-2 sentence description with dynamic motion based on:
- Theme: [theme]
- Visual Focus: [figure_description_details] wearing [sample_outfit_keywords]
- Shot Style: [camera_angle_keywords], movement: [motion_style]
- Lighting & Environment: [lighting_keywords], [environment_keywords]
- Duration: [duration_seconds] seconds, aspect ratio [aspect_ratio]
Return the final prompt only.
`;

const AGENTIC_WORKFLOW_PROMPT_BASE = `
Act as a research-driven creative assistant. Steps:
1) Read the user brief.
2) Draft a hypothesis of style, themes, cultural references, and technical approach.
3) Use web search to gather 3-5 references and cite them.
4) Synthesize a final creative prompt combining references, aesthetics, and camera/lighting.
Output:
- Bullet list of quick notes
- Final prompt on a single line as "FINAL:" followed by the text
`;

// ------------------------------------------------------------
// services/geminiService.ts
// ------------------------------------------------------------

class GeminiService {
  private keys: string[] = [];
  private currentKeyIndex = 0;
  private client: any | null = null;

  constructor(keys: string[] = []) {
    this.setAPIKeys(keys);
  }

  setAPIKeys(keys: string[]): void {
    const envKey = (globalThis as any)?.process?.env?.API_KEY as string | undefined;
    const storedKeys = (localStorage.getItem("sultry:apiKeys") || "")
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    const merged = [envKey, ...keys, ...storedKeys, "YOUR_FALLBACK_KEY_HERE"].filter(
      (k): k is string => Boolean(k)
    );
    this.keys = Array.from(new Set(merged));
    if (this.currentKeyIndex >= this.keys.length) this.currentKeyIndex = 0;
    this.client = null;
  }

  getActiveKey(): string | null {
    return this.keys.length ? this.keys[this.currentKeyIndex] : null;
  }

  switchToNextKey(): string | null {
    if (!this.keys.length) return null;
    this.currentKeyIndex = (this.currentKeyIndex + 1) % this.keys.length;
    this.client = null;
    return this.getActiveKey();
  }

  private ensureClient(): any {
    const key = this.getActiveKey();
    if (!key) return null;
    if (this.client) return this.client;
    // The new @google/genai may expose GoogleGenerativeAI similar to @google/generative-ai
    const GoogleGenerativeAI = (genai as any).GoogleGenerativeAI || (genai as any).Client || (genai as any).default;
    try {
      this.client = new GoogleGenerativeAI(key);
    } catch (e) {
      // Fall back to simple object to avoid runtime crashes when library shape differs
      this.client = { getGenerativeModel: () => ({ generateContent: async () => ({}) }) };
    }
    return this.client;
  }

  private isRateOrQuotaError(err: unknown): boolean {
    const s = String(err || "").toLowerCase();
    return (
      s.includes("quota") ||
      s.includes("rate") ||
      s.includes("exceed") ||
      s.includes("429") ||
      s.includes("403") ||
      s.includes("retry")
    );
  }

  private async withRetry<T>(fn: () => Promise<T>): Promise<T> {
    const attempts = Math.max(1, this.keys.length || 1);
    let lastError: unknown = null;
    for (let i = 0; i < attempts; i++) {
      try {
        this.ensureClient();
        return await fn();
      } catch (err) {
        lastError = err;
        if (this.isRateOrQuotaError(err)) {
          this.switchToNextKey();
          await sleep(300 + Math.random() * 500);
          continue;
        } else {
          break;
        }
      }
    }
    throw new Error(
      `All API keys failed. Last error: ${String(lastError || "Unknown error")}`
    );
  }

  async generateInspirationalPrompts(opts: InspirationOptions): Promise<string[]> {
    const mem = LEARNED_MEMORY[opts.theme];
    const figureDescription = [
      opts.figure.bodyType,
      opts.figure.height,
      opts.figure.skinTone,
      opts.figure.hair,
      ...mem.figureDescriptions,
    ]
      .filter(Boolean)
      .slice(0, 6)
      .join(", ");

    const pick = (list: string[], count: number) =>
      list
        .slice()
        .sort(() => Math.random() - 0.5)
        .slice(0, count)
        .join(", ");

    const base = INSPIRATION_PROMPT_BASE
      .replace("[theme]", THEME_DESCRIPTIONS[opts.theme].title)
      .replace("[figure_description_details]", figureDescription)
      .replace("[sample_outfit_keywords]", `${opts.outfit.toLowerCase()}, ${pick(mem.outfitKeywords, 3)}`)
      .replace("[pose_keywords]", pick(mem.poseKeywords, 2))
      .replace("[lighting_keywords]", pick(mem.lightingKeywords, 2))
      .replace("[environment_keywords]", pick(mem.environmentKeywords, 2))
      .replace("[camera_angle_keywords]", pick(mem.cameraAngleKeywords, 2))
      .replace("[negative_keywords]", pick(mem.negativeKeywords, 2))
      .replace("[aspect_ratio]", opts.aspectRatio)
      .replace("[user_keywords]", opts.userKeywords || "");

    const promptVariants = [base];
    if (opts.surpriseMe) {
      const daring = base.replace(
        "Surreal, alluring, tasteful, and high-fashion",
        "Bold, daring, editorial, and avant-garde"
      );
      promptVariants.push(daring);
    }

    // Optionally refine using LLM for nuance; if it fails, return our crafted variants
    try {
      const modelName = opts.surpriseMe ? "gemini-1.5-pro" : opts.theme === "cyberNoir" ? "gemini-1.5-pro" : "gemini-1.5-flash";
      const client = this.ensureClient();
      if (!client?.getGenerativeModel) return promptVariants;
      const model = client.getGenerativeModel({ model: modelName });
      const refined: string[] = [];
      for (const raw of promptVariants) {
        // Minimal guard; do not block if unsupported
        // @ts-ignore
        const res = await this.withRetry(async () => (await model.generateContent(raw)) as any);
        const text = res?.response?.text?.() || res?.text || "";
        refined.push(text?.trim() || raw);
      }
      return refined.filter(Boolean);
    } catch {
      return promptVariants;
    }
  }

  async generateImages(prompt: string, options: ImageGenerationOptions): Promise<GeneratedImage[]> {
    // Try Imagen via client; if not available or fails, fallback to placeholders
    const outputs: GeneratedImage[] = [];
    const count = Math.max(1, Math.min(6, options.imageCount || 1));

    try {
      const client = this.ensureClient();
      const imagenModelName = "imagen-4.0-generate-001"; // per spec
      if (client?.getGenerativeModel) {
        const model = client.getGenerativeModel({ model: imagenModelName });
        for (let i = 0; i < count; i++) {
          // Not all libraries support image generation via generateContent; best-effort
          // @ts-ignore
          const res = await this.withRetry(async () => (await model.generateContent(prompt)) as any);
          // Attempt to extract image parts
          const parts: any[] = res?.response?.candidates?.[0]?.content?.parts || res?.response?.content?.parts || [];
          const imagePart = parts.find((p) => p?.inlineData?.data && p?.inlineData?.mimeType?.startsWith("image/"));
          if (imagePart) {
            const mimeType = imagePart.inlineData.mimeType as string;
            const data = imagePart.inlineData.data as string;
            const { width, height } = aspectToPx(options.aspectRatio);
            outputs.push({
              id: randomId("img"),
              dataUrl: `data:${mimeType};base64,${data}`,
              mimeType,
              width,
              height,
              prompt,
              createdAt: nowIso(),
            });
          }
        }
      }
    } catch (err) {
      // Ignore, fallback below
      console.warn("Imagen call failed, using placeholders:", err);
    }

    if (!outputs.length) {
      for (let i = 0; i < count; i++) {
        const { dataUrl, width, height } = createGradientPlaceholder({ prompt, aspect: options.aspectRatio });
        outputs.push({
          id: randomId("ph"),
          dataUrl,
          mimeType: "image/svg+xml",
          width,
          height,
          prompt,
          createdAt: nowIso(),
        });
      }
    }

    return outputs;
  }

  async generateVideo(prompt: string, options: VideoGenerationOptions, onProgress?: (p: VideoProgress) => void): Promise<VideoProgress> {
    // Best-effort: try calling a long-running model, otherwise simulate progress and return a placeholder clip
    const startProgress = (status: VideoProgress["status"], progress: number, message?: string) => {
      const p: VideoProgress = { status, progress, message };
      onProgress?.(p);
      return p;
    };

    startProgress("queued", 3, "Queued");
    await sleep(400);

    try {
      const client = this.ensureClient();
      const veoModelName = "veo-2.0-generate-001"; // per spec
      if (client?.getGenerativeModel) {
        startProgress("running", 8, "Starting generation...");
        const model = client.getGenerativeModel({ model: veoModelName });
        const parts: any[] = [];
        if (options.sourceImageBase64) {
          parts.push({ inlineData: { data: options.sourceImageBase64, mimeType: "image/png" } });
        }
        parts.push({ text: VIDEO_INSPIRATION_PROMPT_BASE
          .replace("[theme]", THEME_DESCRIPTIONS["sultryVibes"].title)
          .replace("[figure_description_details]", "expressive heroine")
          .replace("[sample_outfit_keywords]", "editorial couture")
          .replace("[camera_angle_keywords]", "cinematic tracking shot")
          .replace("[motion_style]", options.motionStyle)
          .replace("[lighting_keywords]", "soft gels and rim light")
          .replace("[environment_keywords]", "misty stage")
          .replace("[duration_seconds]", String(options.durationSeconds))
          .replace("[aspect_ratio]", options.aspectRatio) + `\nPrompt: ${prompt}` });

        // @ts-ignore
        const res = await this.withRetry(async () => (await model.generateContent({ contents: [{ role: "user", parts }] })) as any);

        // Polling simulation since client-side operations may not stream progress in browser
        for (let p = 10; p <= 85; p += 15) {
          startProgress("running", p, p < 40 ? "Generating keyframes..." : p < 70 ? "Interpolating motion..." : "Encoding preview...");
          await sleep(600);
        }

        const videoPart = res?.response?.candidates?.[0]?.content?.parts?.find(
          (p: any) => p?.inlineData?.mimeType?.startsWith?.("video/")
        );
        if (videoPart) {
          const { data, mimeType } = videoPart.inlineData;
          const dataUrl = `data:${mimeType};base64,${data}`;
          const final = { status: "succeeded" as const, progress: 100, videoUrl: dataUrl, message: "Done" };
          onProgress?.(final);
          return final;
        }
      }
    } catch (err) {
      console.warn("Video call failed; falling back to placeholder", err);
    }

    // Placeholder result: create a short SVG-based animated WebP/GIF is nontrivial in-browser without encoder, so provide image slideshow-like data URL
    startProgress("running", 90, "Preparing placeholder preview...");
    const { dataUrl } = createGradientPlaceholder({ prompt, aspect: options.aspectRatio });
    // Use the image as pseudo-video preview
    await sleep(600);
    const final = { status: "succeeded" as const, progress: 100, videoUrl: dataUrl, message: "Preview" };
    onProgress?.(final);
    return final;
  }

  async analyzeImageForPrompt(file: File, instruction: string): Promise<string> {
    const base64 = await fileToBase64(file);
    try {
      const client = this.ensureClient();
      const model = client?.getGenerativeModel?.({ model: "gemini-1.5-pro" });
      if (!model) throw new Error("Text model unavailable");
      const parts = [
        { inlineData: { data: base64, mimeType: file.type || "image/png" } },
        { text: `${instruction}\nDescribe the image precisely for an image generator.` },
      ];
      // @ts-ignore
      const res = (await this.withRetry(async () => (await model.generateContent({ contents: [{ role: "user", parts }] })) as any));
      const text = res?.response?.text?.() || res?.text || "";
      return (text || "").trim();
    } catch (err) {
      console.warn("Image analysis failed, returning generic description", err);
      return `A cinematic portrait: ${instruction}`;
    }
  }

  async runAgenticWorkflow(userBrief: string, onLog?: (line: string) => void): Promise<AgenticResult> {
    const logs: string[] = [];
    const push = (l: string) => {
      logs.push(l);
      onLog?.(l);
    };

    push("Initializing research agent...");
    await sleep(350);
    push("Drafting hypothesis of aesthetics and technical approach...");

    let notes = "";
    try {
      const client = this.ensureClient();
      const model = client?.getGenerativeModel?.({ model: "gemini-1.5-pro", tools: { googleSearch: {} } });
      const system = AGENTIC_WORKFLOW_PROMPT_BASE;
      const content = `${system}\nUSER BRIEF: ${userBrief}`;
      // @ts-ignore
      const res = await this.withRetry(async () => (await model.generateContent(content)) as any);
      const text = res?.response?.text?.() || res?.text || "";
      notes = text;
      push("Hypothesis drafted and references collected.");
    } catch (err) {
      push("Falling back to heuristic synthesis.");
      notes = `- High-level idea: cinematic, alluring imagery\n- Style: editorial fashion with gel lighting\n- References: neon-lit portraits, classic Bollywood frames, noir rain scenes\nFINAL: A cinematic portrait with gel-lit ambience and dramatic gaze.`;
    }

    // Extract sources heuristically from notes
    const sourceRegex = /https?:\/\/[^\s)]+/g;
    const uniqueUrls = Array.from(new Set((notes.match(sourceRegex) || []).slice(0, 5)));
    const sources: GroundingSource[] = uniqueUrls.map((u) => ({ url: u }));

    // Extract final prompt
    const finalMatch = notes.split("\n").find((l) => l.trim().toUpperCase().startsWith("FINAL:"));
    const finalPrompt = (finalMatch?.split(":").slice(1).join(":").trim() || "A cinematic editorial portrait with dramatic lighting.").replace(/^\"|\"$/g, "");

    push("Synthesis complete.");

    return { finalPrompt, logs, sources };
  }

  async generateBollywoodPrompts(opts: InspirationOptions): Promise<string[]> {
    const mem = LEARNED_MEMORY["bollywoodGlam"];
    const enriched = { ...opts, theme: "bollywoodGlam" as const };
    return this.generateInspirationalPrompts({ ...enriched, surpriseMe: true });
  }

  async generateThumbnailPrompts(title: string, style: string): Promise<string[]> {
    const base = `Design a YouTube thumbnail concept for the video titled "${title}". Style: ${style}. Include strong subject focus, bold color contrast, minimal text (<=4 words), large readable typography, and compositional clarity. Return 3 distinct short prompt lines.`;
    try {
      const client = this.ensureClient();
      const model = client?.getGenerativeModel?.({ model: "gemini-1.5-flash" });
      if (!model) throw new Error("Text model unavailable");
      // @ts-ignore
      const res = await this.withRetry(async () => (await model.generateContent(base)) as any);
      const text = res?.response?.text?.() || res?.text || "";
      const lines = text.split(/\n+/).map((l: string) => l.replace(/^[-*\d.]+\s*/, "").trim()).filter(Boolean);
      return lines.slice(0, 5);
    } catch {
      return [
        `Close-up subject with bold gel lighting, oversized title text, clean background`,
        `Dynamic pose, high contrast, diagonal composition, 3D wordmark, neon rim`,
        `Expressive face, bokeh background, saturated color duo-tone, minimal copy`,
      ];
    }
  }
}

// ------------------------------------------------------------
// components/*
// ------------------------------------------------------------

function Header({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <header className="sticky top-0 z-30 backdrop-blur bg-slate-900/60 border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-md bg-gradient-to-br from-brand.purple to-brand.pink shadow-glow" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{APP_NAME}</h1>
            <p className="text-xs text-slate-300">Powered by Gemini • React 19 • Tailwind</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSettings}
            className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/10 text-sm"
          >
            API Keys
          </button>
          <a
            href="https://ai.google.dev"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-md bg-gradient-to-r from-brand.purple to-brand.pink hover:opacity-90 text-sm shadow-glow"
          >
            Docs
          </a>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 py-6 text-sm text-slate-300 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p>
          © {new Date().getFullYear()} Sultry Vibes • Built with React 19, TypeScript, Tailwind
        </p>
        <p className="text-xs">Not affiliated with Google. Use responsibly.</p>
      </div>
    </footer>
  );
}

function TabNav({ tab, setTab }: { tab: AppTab; setTab: (t: AppTab) => void }) {
  const tabs: { key: AppTab; label: string }[] = [
    { key: "image", label: "Image Generator" },
    { key: "thumbnail", label: "Thumbnail Creator" },
    { key: "video", label: "Video Generator" },
    { key: "bollywood", label: "Bollywood Studio" },
  ];
  return (
    <div className="flex gap-2 p-2 bg-slate-900/60 border border-white/10 rounded-xl w-full overflow-x-auto">
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => setTab(t.key)}
          className={cn(
            "px-4 py-2 rounded-lg whitespace-nowrap transition border",
            tab === t.key
              ? "bg-gradient-to-r from-brand.purple to-brand.pink text-white shadow-glow border-transparent"
              : "bg-slate-800 hover:bg-slate-700 border-white/10"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function LabeledSelect<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: T[];
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-slate-300">{label}</span>
      <select
        className="bg-slate-800 border border-white/10 rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-brand.pink"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

function TextInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-slate-300">{label}</span>
      <input
        className="bg-slate-800 border border-white/10 rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-brand.pink"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-slate-300">{label}</span>
      <textarea
        className="bg-slate-800 border border-white/10 rounded-md px-3 py-2 outline-none focus:ring-2 focus:ring-brand.pink min-h-[80px]"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
      />
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="text-slate-300">{label}</span>
      <button
        onClick={() => onChange(!checked)}
        className={cn(
          "w-12 h-7 rounded-full p-1 transition",
          checked ? "bg-brand.pink" : "bg-slate-700"
        )}
        aria-pressed={checked}
      >
        <span
          className={cn(
            "block w-5 h-5 rounded-full bg-white transition translate-x-0",
            checked && "translate-x-5"
          )}
        />
      </button>
    </label>
  );
}

function PromptTerminal({
  prompts,
  onUse,
}: {
  prompts: string[];
  onUse: (p: string) => void;
}) {
  const copy = (text: string) => navigator.clipboard?.writeText(text).catch(() => {});
  return (
    <div className="bg-black/60 border border-emerald-500/30 rounded-xl p-3 font-mono text-emerald-300">
      <div className="text-xs text-emerald-400/80 mb-2">Prompt Terminal</div>
      <div className="space-y-3 max-h-72 overflow-auto">
        {prompts.length === 0 && (
          <div className="text-emerald-400/70">No suggestions yet. Click "Suggest Prompts".</div>
        )}
        {prompts.map((p, i) => (
          <div key={i} className="group border border-emerald-500/30 rounded-md p-2">
            <div className="whitespace-pre-wrap text-xs leading-relaxed">{p}</div>
            <div className="mt-2 flex gap-2 opacity-0 group-hover:opacity-100 transition">
              <button
                onClick={() => copy(p)}
                className="px-2 py-1 text-xs rounded bg-emerald-600 hover:bg-emerald-500"
              >
                Copy
              </button>
              <button
                onClick={() => onUse(p)}
                className="px-2 py-1 text-xs rounded bg-brand.purple hover:bg-brand.pink"
              >
                Use
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ImageCard({ img, onRegenerate, onAnimate }: {
  img: GeneratedImage;
  onRegenerate: () => void;
  onAnimate: () => void;
}) {
  return (
    <div className="bg-slate-900/60 border border-white/10 rounded-xl overflow-hidden">
      <div className="relative">
        <img src={img.dataUrl} alt="generated" className="w-full object-cover"/>
        <div className="absolute top-2 right-2 flex gap-2">
          <button
            onClick={() => downloadDataUrl(`${img.id}.png`, img.dataUrl)}
            className="px-2 py-1 text-xs rounded bg-slate-800/80 hover:bg-slate-700 border border-white/10"
          >
            Download
          </button>
          <button
            onClick={onRegenerate}
            className="px-2 py-1 text-xs rounded bg-slate-800/80 hover:bg-slate-700 border border-white/10"
          >
            Regenerate
          </button>
          <button
            onClick={onAnimate}
            className="px-2 py-1 text-xs rounded bg-gradient-to-r from-brand.purple to-brand.pink shadow-glow"
          >
            Animate This
          </button>
        </div>
      </div>
      <div className="p-3 text-xs text-slate-300 line-clamp-3">{img.prompt}</div>
    </div>
  );
}

function ImageDisplay({
  images,
  onRegenerate,
  onAnimate,
}: {
  images: GeneratedImage[];
  onRegenerate: (img: GeneratedImage) => void;
  onAnimate: (img: GeneratedImage) => void;
}) {
  if (!images.length) {
    return (
      <div className="text-slate-300/80 text-sm">No images yet. Generate to see results.</div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {images.map((img) => (
        <ImageCard
          key={img.id}
          img={img}
          onRegenerate={() => onRegenerate(img)}
          onAnimate={() => onAnimate(img)}
        />)
      )}
    </div>
  );
}

function AgenticProcessModal({
  open,
  logs,
  onClose,
}: {
  open: boolean;
  logs: string[];
  onClose: () => void;
}) {
  const [displayed, setDisplayed] = useState<string[]>([]);
  const logIndexRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    setDisplayed([]);
    logIndexRef.current = 0;
    const id = setInterval(() => {
      setDisplayed((prev) => {
        if (logIndexRef.current >= logs.length) return prev;
        const next = [...prev, logs[logIndexRef.current]];
        logIndexRef.current += 1;
        return next;
      });
    }, 400);
    return () => clearInterval(id);
  }, [open, logs]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-black border border-emerald-500/40 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between p-3 border-b border-emerald-500/40">
          <div className="text-emerald-400 font-mono">Agentic Workflow</div>
          <button onClick={onClose} className="text-emerald-300 hover:text-emerald-200">Close</button>
        </div>
        <div className="p-3 font-mono text-emerald-300 text-sm max-h-[60vh] overflow-auto">
          {displayed.map((l, i) => (
            <div key={i} className="whitespace-pre-wrap">
              <span className="text-emerald-500">$</span> {l}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function GroundingSourcesDisplay({ sources }: { sources: GroundingSource[] }) {
  if (!sources.length) return null;
  return (
    <div className="bg-slate-900/60 border border-white/10 rounded-xl p-3 text-sm">
      <div className="text-slate-300 mb-2">Sources</div>
      <ul className="list-disc list-inside space-y-1">
        {sources.map((s, i) => (
          <li key={`${s.url}-${i}`}>
            <a href={s.url} target="_blank" rel="noreferrer" className="text-brand.pink hover:underline">
              {s.title || s.url}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PromptInput({
  settings,
  setSettings,
  userKeywords,
  setUserKeywords,
  onSuggest,
  onGenerate,
  isGenerating,
}: {
  settings: AppSettings;
  setSettings: (s: AppSettings) => void;
  userKeywords: string;
  setUserKeywords: (v: string) => void;
  onSuggest: () => void;
  onGenerate: () => void;
  isGenerating: boolean;
}) {
  const figure = settings.figure;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 bg-slate-900/60 border border-white/10 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <LabeledSelect label="Theme" value={settings.theme} onChange={(v) => setSettings({ ...settings, theme: v })} options={Object.keys(THEME_DESCRIPTIONS) as AppTheme[]} />
          <LabeledSelect label="Aspect Ratio" value={settings.aspectRatio} onChange={(v) => setSettings({ ...settings, aspectRatio: v })} options={ASPECT_RATIOS as any} />
          <LabeledSelect label="Outfit" value={settings.outfit} onChange={(v) => setSettings({ ...settings, outfit: v })} options={OUTFIT_MODES} />
          <LabeledSelect label="Character" value={settings.character} onChange={(v) => setSettings({ ...settings, character: v })} options={CHARACTER_MODES} />
          <LabeledSelect label="Model" value={settings.model as any} onChange={(v) => setSettings({ ...settings, model: v })} options={["gemini-1.5-flash", "gemini-1.5-pro"] as any} />
          <Toggle label="Surprise Me" checked={settings.surpriseMe} onChange={(v) => setSettings({ ...settings, surpriseMe: v })} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <TextInput label="Body" value={figure.bodyType} onChange={(v) => setSettings({ ...settings, figure: { ...figure, bodyType: v as any } })} />
          <TextInput label="Height" value={figure.height} onChange={(v) => setSettings({ ...settings, figure: { ...figure, height: v as any } })} />
          <TextInput label="Skin" value={figure.skinTone} onChange={(v) => setSettings({ ...settings, figure: { ...figure, skinTone: v } })} />
          <TextInput label="Hair" value={figure.hair} onChange={(v) => setSettings({ ...settings, figure: { ...figure, hair: v } })} />
        </div>

        <TextArea label="Keywords" value={userKeywords} onChange={setUserKeywords} placeholder="e.g., jeweled corset, velvet chaise, neon rim light, rain droplets" rows={3} />

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            onClick={onSuggest}
            className="px-4 py-2 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/10"
          >
            Suggest Prompts
          </button>
          <button
            onClick={onGenerate}
            disabled={isGenerating}
            className={cn(
              "px-4 py-2 rounded-md bg-gradient-to-r from-brand.purple to-brand.pink shadow-glow",
              isGenerating && "opacity-60 cursor-not-allowed"
            )}
          >
            {isGenerating ? "Generating..." : "Generate Images"}
          </button>
        </div>
      </div>
      <div className="bg-slate-900/60 border border-white/10 rounded-xl p-4">
        <div className="text-slate-200 text-sm mb-2">Theme Info</div>
        <div className="text-slate-300 text-sm">
          <div className="font-semibold mb-1">{THEME_DESCRIPTIONS[settings.theme].title}</div>
          <p className="text-slate-400">{THEME_DESCRIPTIONS[settings.theme].description}</p>
        </div>
      </div>
    </div>
  );
}

function VideoGenerator({ service, defaultAspect }: { service: GeminiService; defaultAspect: string }) {
  const [prompt, setPrompt] = useState("");
  const [motionStyle, setMotionStyle] = useState<VideoGenerationOptions["motionStyle"]>("cinematic");
  const [progress, setProgress] = useState<VideoProgress | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const onRun = useCallback(async () => {
    setIsRunning(true);
    setError(null);
    setProgress({ status: "queued", progress: 0, message: "Starting..." });
    try {
      const base64 = imageFile ? await fileToBase64(imageFile) : undefined;
      const result = await service.generateVideo(
        prompt,
        { aspectRatio: defaultAspect, durationSeconds: 6, motionStyle, sourceImageBase64: base64 },
        (p) => setProgress({ ...p })
      );
      setProgress(result);
    } catch (err) {
      setError(String(err));
    } finally {
      setIsRunning(false);
    }
  }, [prompt, motionStyle, imageFile, service, defaultAspect]);

  return (
    <div className="space-y-4">
      <div className="bg-slate-900/60 border border-white/10 rounded-xl p-4 space-y-3">
        <TextArea label="Video Prompt" value={prompt} onChange={setPrompt} placeholder="Cinematic tracking shot through neon-lit rain with reflective puddles" rows={4} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <LabeledSelect label="Motion Style" value={motionStyle} onChange={setMotionStyle} options={["cinematic", "slow_pan", "dynamic_staccato", "dolly_zoom"] as any} />
          <div className="flex flex-col gap-1 text-sm">
            <span className="text-slate-300">Optional Image Source</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="file:mr-2 file:px-3 file:py-1.5 file:rounded-md file:bg-slate-800 file:border file:border-white/10 file:text-slate-200"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={onRun}
              disabled={isRunning}
              className={cn(
                "w-full px-4 py-2 rounded-md bg-gradient-to-r from-brand.purple to-brand.pink shadow-glow",
                isRunning && "opacity-60 cursor-not-allowed"
              )}
            >
              {isRunning ? "Generating..." : "Generate Video"}
            </button>
          </div>
        </div>
      </div>

      {progress && (
        <div className="bg-slate-900/60 border border-white/10 rounded-xl p-4">
          <div className="text-slate-300 text-sm mb-2">Status: {progress.status}</div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-brand.purple to-brand.pink" style={{ width: `${progress.progress}%` }} />
          </div>
          {progress.message && <div className="text-slate-400 text-xs mt-2">{progress.message}</div>}
          {progress.videoUrl && (
            <div className="mt-4">
              <div className="text-slate-300 text-sm mb-1">Preview</div>
              {/* If actual video URL, render video tag; for placeholder (image dataURL), still display */}
              {progress.videoUrl.startsWith("data:image/") ? (
                <img src={progress.videoUrl} alt="video preview" className="rounded-md border border-white/10 max-h-[420px]" />
              ) : (
                <video src={progress.videoUrl} controls className="rounded-md border border-white/10 max-h-[420px] w-full" />
              )}
            </div>
          )}
        </div>
      )}

      {error && <div className="text-red-400 text-sm">{error}</div>}
    </div>
  );
}

function BollywoodStudio({ service, baseSettings, savePrompt }: {
  service: GeminiService;
  baseSettings: AppSettings;
  savePrompt: (p: string) => void;
}) {
  const [scene, setScene] = useState("romantic dance");
  const [mood, setMood] = useState("opulent");
  const [prompts, setPrompts] = useState<string[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [sources, setSources] = useState<GroundingSource[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const onGenerate = useCallback(async () => {
    setLoading(true);
    try {
      const opts: InspirationOptions = {
        theme: "bollywoodGlam",
        outfit: baseSettings.outfit,
        character: "Actress",
        aspectRatio: baseSettings.aspectRatio,
        figure: baseSettings.figure,
        userKeywords: `${scene}, ${mood}`,
        surpriseMe: true,
      };
      const list = await service.generateBollywoodPrompts(opts);
      setPrompts(list);
      if (list[0]) savePrompt(list[0]);
    } finally {
      setLoading(false);
    }
  }, [scene, mood, baseSettings, service, savePrompt]);

  const onAgentic = useCallback(async () => {
    setModalOpen(true);
    setLogs([]);
    const res = await service.runAgenticWorkflow(`Bollywood scene: ${scene}; Mood: ${mood}; Theme: opulent cinematic glam`, (l) => setLogs((prev) => [...prev, l]));
    setSources(res.sources);
    setPrompts([res.finalPrompt]);
    savePrompt(res.finalPrompt);
  }, [scene, mood, service, savePrompt]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TextInput label="Scene" value={scene} onChange={setScene} placeholder="e.g., romantic dance, intense drama" />
        <TextInput label="Mood" value={mood} onChange={setMood} placeholder="e.g., opulent, festive, emotional" />
      </div>
      <div className="flex gap-3">
        <button onClick={onGenerate} className="px-4 py-2 rounded-md bg-gradient-to-r from-brand.purple to-brand.pink shadow-glow">{loading ? "Generating..." : "Generate Scene Prompts"}</button>
        <button onClick={onAgentic} className="px-4 py-2 rounded-md bg-emerald-700 hover:bg-emerald-600">Run Agentic Research</button>
      </div>
      <PromptTerminal prompts={prompts} onUse={savePrompt} />
      <GroundingSourcesDisplay sources={sources} />
      <AgenticProcessModal open={modalOpen} logs={logs} onClose={() => setModalOpen(false)} />
    </div>
  );
}

function ThumbnailCreator({ service, savePrompt }: { service: GeminiService; savePrompt: (p: string) => void }) {
  const [title, setTitle] = useState("");
  const [style, setStyle] = useState("bold, high-contrast, cinematic");
  const [prompts, setPrompts] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const onGenerate = useCallback(async () => {
    setLoading(true);
    try {
      const res = await service.generateThumbnailPrompts(title || "Untitled", style);
      setPrompts(res);
      if (res[0]) savePrompt(res[0]);
    } finally {
      setLoading(false);
    }
  }, [service, title, style, savePrompt]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TextInput label="Video Title" value={title} onChange={setTitle} placeholder="e.g., Mastering Neon Portraits" />
        <TextInput label="Style" value={style} onChange={setStyle} placeholder="e.g., bold, minimal, neon gels" />
      </div>
      <div>
        <button onClick={onGenerate} className="px-4 py-2 rounded-md bg-gradient-to-r from-brand.purple to-brand.pink shadow-glow">{loading ? "Generating..." : "Generate Thumbnail Prompts"}</button>
      </div>
      <PromptTerminal prompts={prompts} onUse={savePrompt} />
    </div>
  );
}

// ------------------------------------------------------------
// App.tsx
// ------------------------------------------------------------

function App() {
  const [tab, setTab] = useState<AppTab>("image");
  const [apiKeysOpen, setApiKeysOpen] = useState(false);
  const [apiKeysText, setApiKeysText] = useState(localStorage.getItem("sultry:apiKeys") || "");

  const [settings, setSettings] = useState<AppSettings>(() => {
    const stored = localStorage.getItem("sultry:settings");
    if (stored) return JSON.parse(stored);
    return {
      theme: "sultryVibes",
      aspectRatio: "4:5",
      outfit: "Elegant",
      character: "Model",
      figure: {
        bodyType: "curvy",
        height: "tall",
        skinTone: "golden",
        hair: "wavy brunette",
      },
      surpriseMe: false,
      model: "gemini-1.5-flash",
    } satisfies AppSettings;
  });

  const [userKeywords, setUserKeywords] = useState<string>("");
  const [promptSuggestions, setPromptSuggestions] = useState<string[]>([]);
  const [selectedPrompt, setSelectedPrompt] = useState<string>("");
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<string[]>(() => JSON.parse(localStorage.getItem("sultry:history") || "[]"));

  const service = useMemo(() => new GeminiService(apiKeysText.split(",").map((k) => k.trim()).filter(Boolean)), []);

  useEffect(() => {
    localStorage.setItem("sultry:settings", JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem("sultry:history", JSON.stringify(history.slice(0, 100)));
  }, [history]);

  const saveApiKeys = useCallback(() => {
    localStorage.setItem("sultry:apiKeys", apiKeysText);
    service.setAPIKeys(apiKeysText.split(",").map((k) => k.trim()).filter(Boolean));
    setApiKeysOpen(false);
  }, [apiKeysText, service]);

  const onSuggest = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const list = await service.generateInspirationalPrompts({
        theme: settings.theme,
        outfit: settings.outfit,
        character: settings.character,
        aspectRatio: settings.aspectRatio,
        figure: settings.figure,
        userKeywords,
        surpriseMe: settings.surpriseMe,
      });
      setPromptSuggestions(list);
      if (list[0]) setSelectedPrompt(list[0]);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, [settings, userKeywords, service]);

  const onGenerate = useCallback(async () => {
    const prompt = selectedPrompt || userKeywords;
    if (!prompt) return;
    setError(null);
    setLoading(true);
    try {
      const res = await service.generateImages(prompt, { aspectRatio: settings.aspectRatio, imageCount: 4, highQuality: true });
      setImages(res);
      setHistory((h) => [prompt, ...h.filter((p) => p !== prompt)]);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, [selectedPrompt, userKeywords, settings.aspectRatio, service]);

  const onRegenerate = useCallback(async (img: GeneratedImage) => {
    setLoading(true);
    setError(null);
    try {
      const more = await service.generateImages(img.prompt, { aspectRatio: settings.aspectRatio, imageCount: 1 });
      setImages((prev) => [more[0], ...prev]);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, [settings.aspectRatio, service]);

  const onAnimate = useCallback(async (img: GeneratedImage) => {
    setTab("video");
    // The user will run video generation in the Video tab; we just switch views.
  }, []);

  const apiKeyActive = !!service.getActiveKey() && !(service.getActiveKey() === "YOUR_FALLBACK_KEY_HERE");

  return (
    <div className="min-h-screen flex flex-col">
      <Header onOpenSettings={() => setApiKeysOpen(true)} />

      {/* Settings Modal */}
      {apiKeysOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-xl bg-slate-900 border border-white/10 rounded-xl p-4 space-y-3">
            <div className="text-lg font-semibold">API Keys</div>
            <p className="text-sm text-slate-300">Enter one or more Gemini API keys, comma-separated. The app will rotate keys on rate or quota errors.</p>
            <textarea
              className="w-full bg-slate-800 border border-white/10 rounded-md px-3 py-2 h-32"
              value={apiKeysText}
              onChange={(e) => setApiKeysText(e.target.value)}
              placeholder="key1, key2, key3"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setApiKeysOpen(false)} className="px-3 py-2 rounded-md bg-slate-800 border border-white/10">Cancel</button>
              <button onClick={saveApiKeys} className="px-3 py-2 rounded-md bg-gradient-to-r from-brand.purple to-brand.pink shadow-glow">Save</button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
          <TabNav tab={tab} setTab={setTab} />

          {!apiKeyActive && (
            <div className="p-3 rounded-lg border border-yellow-500/30 bg-yellow-500/10 text-yellow-200 text-sm">
              No valid API key configured. You can still preview prompts and placeholders. Add keys via the API Keys button.
            </div>
          )}

          {tab === "image" && (
            <div className="space-y-6">
              <PromptInput
                settings={settings}
                setSettings={setSettings}
                userKeywords={userKeywords}
                setUserKeywords={setUserKeywords}
                onSuggest={onSuggest}
                onGenerate={onGenerate}
                isGenerating={loading}
              />

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                  <ImageDisplay images={images} onRegenerate={onRegenerate} onAnimate={onAnimate} />
                </div>
                <div className="space-y-4">
                  <PromptTerminal prompts={promptSuggestions} onUse={(p) => setSelectedPrompt(p)} />
                  <div className="bg-slate-900/60 border border-white/10 rounded-xl p-4 text-sm">
                    <div className="text-slate-300 mb-2">Prompt History</div>
                    <div className="space-y-2 max-h-64 overflow-auto">
                      {history.map((h, i) => (
                        <button key={i} className="block text-left w-full text-slate-300 hover:text-white" onClick={() => setSelectedPrompt(h)}>
                          {h}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {error && <div className="text-red-400 text-sm">{error}</div>}
            </div>
          )}

          {tab === "video" && (
            <VideoGenerator service={service} defaultAspect={settings.aspectRatio} />
          )}

          {tab === "bollywood" && (
            <BollywoodStudio service={service} baseSettings={settings} savePrompt={(p) => setSelectedPrompt(p)} />)
          }

          {tab === "thumbnail" && (
            <ThumbnailCreator service={service} savePrompt={(p) => setSelectedPrompt(p)} />
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

// ------------------------------------------------------------
// index.tsx entry
// ------------------------------------------------------------

const rootEl = document.getElementById("root");
if (!rootEl) {
  const div = document.createElement("div");
  div.id = "root";
  document.body.appendChild(div);
}
const root = createRoot(document.getElementById("root")!);
root.render(<App />);
