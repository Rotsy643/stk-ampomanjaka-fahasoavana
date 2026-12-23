// Les réactions des publications et du chat
export const REACTION_LIST = [
  { emoji: "❤️", label: "J'adore" },
  { emoji: "😂", label: "Hahaha" },
  { emoji: "😮", label: "Wouah" },
  { emoji: "😢", label: "Triste" },
  { emoji: "🙏", label: "Amen" },
  { emoji: "👏", label: "Bravo" },
];
export const REACTIONS = REACTION_LIST.map(r => r.emoji);
