import { EmotionArtwork } from "./emotion-artwork";
import { EMOTIONS } from "@/lib/emotions/data";
import styles from "./emotion-project-preview.module.css";

export function EmotionProjectPreview() {
  return (
    <span className={styles.preview} aria-hidden="true">
      {[EMOTIONS[0], EMOTIONS[4], EMOTIONS[6]].map((emotion) => (
        <EmotionArtwork
          key={emotion.id}
          emotion={emotion}
          decorative
          size={120}
        />
      ))}
    </span>
  );
}
