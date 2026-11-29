import Image from "next/image";
import { EMOTION_BY_ID, type EmotionId } from "@/lib/emotions/data";
import styles from "./emotion-game.module.css";

export function EmotionPictureOptions({
  options,
  onChoose,
}: {
  options: readonly EmotionId[];
  onChoose: (emotionId: EmotionId) => void;
}) {
  return (
    <div
      className={styles.pictureOptions}
      role="group"
      aria-label="Elige una bolita"
    >
      {options.map((option, index) => {
        const candidate = EMOTION_BY_ID[option];
        return (
          <button
            type="button"
            key={option}
            onClick={() => onChoose(option)}
            aria-label={`Bolita ${index + 1}. ${candidate.imageDescription}`}
          >
            <Image
              src={candidate.image}
              alt=""
              width={360}
              height={360}
              unoptimized
            />
            <span className={styles.optionCaption}>
              <span>Bolita {index + 1}</span>
              <span aria-hidden="true">↗</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
