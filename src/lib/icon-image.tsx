import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// PNG app icons drawn from src/app/icon.svg. Full-bleed (no rounded corners):
// phones apply their own mask.
const svg = readFileSync(join(process.cwd(), "src/app/icon.svg"), "utf8").replace('rx="14"', 'rx="0"');
const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

export function iconImage(px: number) {
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img>
    <img src={src} width={px} height={px} alt="" />,
    { width: px, height: px },
  );
}
