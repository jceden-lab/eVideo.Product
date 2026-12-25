import chIconEotUrl from "cherry-markdown/dist/fonts/ch-icon.eot?url";
import chIconSvgUrl from "cherry-markdown/dist/fonts/ch-icon.svg?url";
import chIconTtfUrl from "cherry-markdown/dist/fonts/ch-icon.ttf?url";
import chIconWoffUrl from "cherry-markdown/dist/fonts/ch-icon.woff?url";
import chIconWoff2Url from "cherry-markdown/dist/fonts/ch-icon.woff2?url";

const upstreamCherryIconFontStyleId = "tdesign-wc-cherry-icon-font";
const cherryIconFontUrls = {
  "../assets/ch-icon.eot?#iefix": `${chIconEotUrl}?#iefix`,
  "../assets/ch-icon.eot": chIconEotUrl,
  "../assets/ch-icon.woff2": chIconWoff2Url,
  "../assets/ch-icon.woff": chIconWoffUrl,
  "../assets/ch-icon.ttf": chIconTtfUrl,
  "../assets/ch-icon.svg#ch-icon": `${chIconSvgUrl}#ch-icon`,
};

let observer: MutationObserver | undefined;

function installCherryIconFont() {
  const style = document.getElementById(upstreamCherryIconFontStyleId) as HTMLStyleElement | null;
  const css = style?.textContent;
  if (!style || !css?.includes("../assets/ch-icon.")) return;
  style.textContent = Object.entries(cherryIconFontUrls)
    .reduce((content, [runtimeUrl, assetUrl]) => content.replaceAll(runtimeUrl, assetUrl), css);
}

export function ensureCherryIconFont() {
  installCherryIconFont();
  if (observer) return;
  observer = new MutationObserver(installCherryIconFont);
  observer.observe(document.head, { childList: true });
}
