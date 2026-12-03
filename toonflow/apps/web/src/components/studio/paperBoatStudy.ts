import frame from "@toonflow/assets/paperBoatFrame.svg";
import angle from "@toonflow/assets/paperBoatAngle.svg";

export const paperBoatStudy = [
  { name: "V1 原稿", shot: "河岸中景", img: frame, note: "先交代岸线和水面，让纸船成为镜头里的一个小动作。" },
  { name: "V2 修订", shot: "低机位近景", img: angle, note: "把视线降到水面，船头的折痕成为焦点，背景退到远处。" },
] as const;
