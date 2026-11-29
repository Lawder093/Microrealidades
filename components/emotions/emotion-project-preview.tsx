import Image from "next/image";
import { EMOTIONS } from "@/lib/emotions/data";
import styles from "./emotion-project-preview.module.css";

export function EmotionProjectPreview() {
  return (
    <span className={styles.preview} aria-hidden="true">
      {[EMOTIONS[0], EMOTIONS[4], EMOTIONS[6]].map((emotion) => (
        <Image
          key={emotion.id}
          src={emotion.image}
          alt=""
          width={120}
          height={120}
          unoptimized
        />
      ))}
    </span>
  );
}
