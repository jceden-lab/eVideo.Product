import { ref, watchEffect } from "vue";
import { accentSchemes } from "@/lib/accentSchemes";
import { uiSettings } from "@/stores/settings";

export function registerAppearance(studioCanvas = () => false, useBackgroundTint = () => false) {
  const hostWindow = window as Window & {
    __electrobunSendToHost?: (message: { type: "appearance"; dark: boolean; backgroundColor: string; textColor: string }) => void;
  };
  const palette = window === window.top && hostWindow.__electrobunSendToHost ? document.createElement("canvas") : undefined;
  if (palette) palette.width = palette.height = 1;
  const paletteContext = palette?.getContext("2d", { willReadFrequently: true });
  function nativeColor(cssColor: string, fallback: string) {
    if (!paletteContext) return fallback;
    // The pinned desktop color parser cannot read CSS Color 4 (e.g. OKLCH).
    paletteContext.clearRect(0, 0, 1, 1);
    paletteContext.fillStyle = fallback;
    paletteContext.fillStyle = cssColor.trim();
    paletteContext.fillRect(0, 0, 1, 1);
    const rgb = paletteContext.getImageData(0, 0, 1, 1).data.subarray(0, 3);
    return `#${Array.from(rgb, channel => channel.toString(16).padStart(2, "0")).join("")}`;
  }
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  const systemDark = ref(systemTheme.matches);
  const updateSystemTheme = (event: MediaQueryListEvent) => { systemDark.value = event.matches; };
  systemTheme.addEventListener("change", updateSystemTheme);
  const stop = watchEffect(() => {
    const { theme, primaryColor, colorScheme, backgroundMode, backgroundTint, fontScale, radius } = uiSettings.value;
    const dark = theme === "system" ? systemDark.value : theme === "studio" ? studioCanvas() : theme === "dark";
    const root = document.documentElement;
    const workbench = useBackgroundTint();
    const tinted = workbench && backgroundMode !== 'neutral';
    root.classList.toggle('workbenchAppearance', workbench);
    root.classList.toggle('neutralWorkbench', workbench && !tinted);
    root.classList.toggle("tintedAppearance", tinted);
    const scheme = accentSchemes.find(item => item.id === colorScheme);
    const seed = scheme?.seed ?? primaryColor;
    if (tinted) root.style.setProperty("--backgroundTint", backgroundMode === "custom" && backgroundTint ? backgroundTint : seed);
    else root.style.removeProperty("--backgroundTint");
    if (workbench && colorScheme !== "default") root.style.setProperty("--workbenchAccentSeed", seed);
    else root.style.removeProperty("--workbenchAccentSeed");
    root.classList.toggle("dark", dark);
    root.setAttribute("theme-mode", dark ? "dark" : "light");
    root.style.colorScheme = dark ? "dark" : "light";
    root.style.fontSize = `${(16 * fontScale) / 100}px`;
    root.style.setProperty("--ui-radius", `${radius}px`);
    root.dataset.evideoColorScheme = colorScheme;
    const primary = workbench ? "var(--workbenchAction)" : primaryColor;
    root.style.setProperty("--el-color-primary", primary);
    for (let level = 1; level <= 9; level++) {
      root.style.setProperty(`--el-color-primary-light-${level}`,
        `color-mix(in srgb, ${primary} ${100 - level * 10}%, ${dark ? "#141414" : "#fff"})`);
    }
    root.style.setProperty("--el-color-primary-dark-2", `color-mix(in srgb, ${primary} 80%, ${dark ? "#fff" : "#000"})`);
    if (window === window.top && hostWindow.__electrobunSendToHost) {
      const style = getComputedStyle(root);
      hostWindow.__electrobunSendToHost({
        type: "appearance",
        dark,
        backgroundColor: nativeColor(style.getPropertyValue("--el-bg-color"), dark ? "#25272a" : "#ffffff"),
        textColor: nativeColor(style.getPropertyValue("--el-text-color-primary"), dark ? "#e5e8ec" : "#171717"),
      });
    }
  });
  return () => {
    stop();
    document.documentElement.classList.remove('workbenchAppearance', 'neutralWorkbench', 'tintedAppearance');
    document.documentElement.style.removeProperty("--backgroundTint");
    document.documentElement.style.removeProperty("--workbenchAccentSeed");
    systemTheme.removeEventListener("change", updateSystemTheme);
  };
}
