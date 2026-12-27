// Child-friendly avatars & option lists for Module 1 (User Management & Auth)

export const STUDENT_AVATARS = [
  { key: "cat", emoji: "🐱", label: "Mittens the Cat", bg: "#ffd9ec" },
  { key: "dino", emoji: "🦕", label: "Dipo the Dino", bg: "#c9f0d8" },
  { key: "bear", emoji: "🐻", label: "Bobo the Bear", bg: "#ffe4c4" },
  { key: "bunny", emoji: "🐰", label: "Pip the Bunny", bg: "#e4d9ff" },
  { key: "panda", emoji: "🐼", label: "Pani the Panda", bg: "#d9eeff" },
  { key: "fox", emoji: "🦊", label: "Fino the Fox", bg: "#ffdcc9" },
  { key: "owl", emoji: "🦉", label: "Ollie the Owl", bg: "#fff0b8" },
  { key: "dolphin", emoji: "🐬", label: "Splash the Dolphin", bg: "#cceeff" },
];

export function getAvatarMeta(avatarKey) {
  return (
    STUDENT_AVATARS.find((item) => item.key === avatarKey) || STUDENT_AVATARS[0]
  );
}

export const SPECIAL_NEED_OPTIONS = [
  "Mild Intellectual Difficulty",
  "Autism Spectrum",
  "Speech & Communication",
  "Global Developmental Delay",
  "General Learning Support",
];

export const LEARNING_PREFERENCE_OPTIONS = [
  "Visual & Audio",
  "Visual & Interactive",
  "Audio Guided",
  "Repetitive Practice",
  "Short Guided Steps",
];

export const DEFAULT_ACCESSIBILITY_SETTINGS = {
  largeText: false,
  highContrast: false,
  audioCues: true,
  reduceMotion: false,
};
