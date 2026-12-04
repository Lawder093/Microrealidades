import Image from "next/image";
import type { Emotion } from "@/lib/emotions/data";
import styles from "./emotion-artwork.module.css";

export function EmotionArtwork({
  emotion,
  decorative = false,
  className = "",
  size = 360,
}: {
  emotion: Pick<Emotion, "image" | "imageDescription">;
  decorative?: boolean;
  className?: string;
  size?: number;
}) {
  return (
    <span className={`${styles.frame} ${className}`} aria-hidden={decorative || undefined}>
      <Image
        src={emotion.image}
        alt={decorative ? "" : emotion.imageDescription}
        width={size}
        height={size}
        unoptimized
      />
    </span>
  );
}
