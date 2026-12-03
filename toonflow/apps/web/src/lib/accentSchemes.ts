export const accentSchemes = [
  { id: "default", label: "默认", seed: "oklch(0.205 0 0)" },
  { id: "azure", label: "蔚蓝", seed: "oklch(0.55 0.18 255)" },
  { id: "amber", label: "琥珀", seed: "oklch(0.68 0.16 55)" },
  { id: "jade", label: "翡翠", seed: "oklch(0.6 0.13 152)" },
  { id: "orchid", label: "兰紫", seed: "oklch(0.58 0.17 335)" },
  { id: "graphite", label: "石墨", seed: "oklch(0.45 0.03 240)" },
] as const;
export type AccentScheme = typeof accentSchemes[number]["id"] | "custom";
