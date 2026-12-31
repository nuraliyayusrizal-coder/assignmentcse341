// Child-friendly avatars & option lists for Module 1 (User Management & Auth)

export const STUDENT_AVATARS = [
  { key: "cat", emoji: "🐱", label: "Mittens the Cat", bg: "#ffd9ec" },
  { key: "dog", emoji: "🐶", label: "Buddy the Dog", bg: "#ffe9cc" },
  { key: "dino", emoji: "🦕", label: "Dipo the Dino", bg: "#c9f0d8" },
  { key: "bear", emoji: "🐻", label: "Bobo the Bear", bg: "#f5dec9" },
  { key: "bunny", emoji: "🐰", label: "Pip the Bunny", bg: "#e4d9ff" },
  { key: "panda", emoji: "🐼", label: "Pani the Panda", bg: "#d9eeff" },
  { key: "fox", emoji: "🦊", label: "Fino the Fox", bg: "#ffdcc9" },
  { key: "owl", emoji: "🦉", label: "Ollie the Owl", bg: "#fff0b8" },
  { key: "dolphin", emoji: "🐬", label: "Splash the Dolphin", bg: "#cceeff" },
  { key: "lion", emoji: "🦁", label: "Leo the Lion", bg: "#ffebb3" },
  { key: "tiger", emoji: "🐯", label: "Tigi the Tiger", bg: "#ffe0bd" },
  { key: "frog", emoji: "🐸", label: "Hoppy the Frog", bg: "#d2f5cd" },
  { key: "penguin", emoji: "🐧", label: "Pingu the Penguin", bg: "#d8eafc" },
  { key: "unicorn", emoji: "🦄", label: "Star the Unicorn", bg: "#f5dbff" },
  { key: "koala", emoji: "🐨", label: "Koko the Koala", bg: "#e3e8f0" },
  { key: "turtle", emoji: "🐢", label: "Toto the Turtle", bg: "#ccf0e2" },
  { key: "butterfly", emoji: "🦋", label: "Bella the Butterfly", bg: "#d9e7ff" },
  { key: "octopus", emoji: "🐙", label: "Otto the Octopus", bg: "#ffdae6" },
  { key: "monkey", emoji: "🐵", label: "Momo the Monkey", bg: "#f2e1c9" },
  { key: "duck", emoji: "🦆", label: "Sunny the Duck", bg: "#fff6bf" },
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
