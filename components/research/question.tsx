"use client";
/* eslint-disable @next/next/no-img-element -- Imágenes privadas con autorización propia y URL de objeto, sin caché pública. */
import { ResearchField } from "./field";
import { useEffect, useId, useRef, useState } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import type {
  PublicResearchInstrument,
  ResearchAnswer,
} from "@/lib/research/schema";
import styles from "./research.module.css";
type Item = PublicResearchInstrument["items"][number];
export function ResearchImage({
  id,
  alt,
  slug,
  versionId,
}: {
  id: string;
  alt: string;
  slug?: string;
  versionId?: string;
}) {
  const { authFetch } = useMicrohubAuth(),
    [url, setUrl] = useState(""),
    [failed, setFailed] = useState(false);
  const endpoint =
    "/api/investigacion/media?id=" +
    encodeURIComponent(id) +
    (slug
      ? "&slug=" + encodeURIComponent(slug)
      : versionId
        ? "&versionId=" + versionId
        : "");
  useEffect(() => {
    if (slug) return;
    let active = true,
      blobUrl = "";
    void authFetch(endpoint)
      .then(async (r) => {
        if (!r.ok) throw Error();
        blobUrl = URL.createObjectURL(await r.blob());
        if (active) setUrl(blobUrl);
        else URL.revokeObjectURL(blobUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [authFetch, endpoint, slug]);
  if (failed)
    return (
      <p role="alert">
        No se pudo cargar la imagen autorizada. Reintenta antes de responder.
      </p>
    );
  if (!slug && !url) return <p role="status">Cargando imagen privada…</p>;
  return (
    <img
      className={styles.questionImage}
      src={slug ? endpoint : url}
      alt={alt}
      loading="lazy"
    />
  );
}
export function ResearchQuestion({
  item,
  value,
  onChange,
  optionOrder,
  slug,
  versionId,
  focus = false,
}: {
  item: Item;
  value: ResearchAnswer | undefined;
  onChange: (value: ResearchAnswer) => void;
  optionOrder?: string[];
  slug?: string;
  versionId?: string;
  focus?: boolean;
}) {
  const uid = useId(),
    heading = useRef<HTMLHeadingElement>(null),
    [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [item.id, focus]);
  const options = optionOrder?.length
    ? optionOrder
        .map((id) => item.options.find((o) => o.id === id))
        .filter((o): o is Item["options"][number] => Boolean(o))
    : item.options;
  const radio = (
    option: { id: string; label: string },
    answer: string | number,
  ) => (
    <label className={styles.option} key={option.id}>
      <input
        type="radio"
        name={uid}
        checked={value === answer}
        onChange={() => onChange(answer)}
      />
      <span>{option.label}</span>
    </label>
  );
  const rank =
    pendingOrder ?? (Array.isArray(value) ? value : options.map((o) => o.id));
  return (
    <div className={styles.question}>
      <h2 id={uid + "-question"} ref={heading} tabIndex={-1}>
        {item.prompt}
      </h2>
      <p className={styles.muted}>
        {item.required
          ? "Respuesta obligatoria."
          : "Puedes omitir esta pregunta."}
      </p>
      {item.imageId && (
        <ResearchImage
          id={item.imageId}
          alt={item.imageAlt ?? ""}
          slug={slug}
          versionId={versionId}
        />
      )}
      <fieldset aria-labelledby={uid + "-question"}>
        {item.type === "open" ? (
          <ResearchField className={styles.field}>
            Tu respuesta
            <textarea
              maxLength={8000}
              value={typeof value === "string" ? value : ""}
              onChange={(e) => onChange(e.target.value || null)}
              rows={5}
            />
            <span>
              No incluyas nombres, datos de contacto ni información que
              identifique a otras personas.
            </span>
          </ResearchField>
        ) : item.type === "numeric" || item.type === "semantic" ? (
          <div>
            <p>
              {item.range?.left} · {item.range?.min} — {item.range?.max} ·{" "}
              {item.range?.right}
            </p>
            {item.type === "semantic" &&
            item.range &&
            (item.range.max - item.range.min) / item.range.step <= 10 ? (
              <div className={styles.options}>
                {Array.from(
                  {
                    length:
                      Math.floor(
                        (item.range.max - item.range.min) / item.range.step,
                      ) + 1,
                  },
                  (_, j) => {
                    const n = item.range!.min + j * item.range!.step;
                    return radio(
                      {
                        id: String(n),
                        label: `${n}${j === 0 ? " · " + item.range!.left : n === item.range!.max ? " · " + item.range!.right : ""}`,
                      },
                      n,
                    );
                  },
                )}
              </div>
            ) : (
              <ResearchField className={styles.field}>
                Valor numérico
                <input
                  type="number"
                  inputMode="decimal"
                  min={item.range?.min}
                  max={item.range?.max}
                  step={item.range?.step}
                  value={typeof value === "number" ? value : ""}
                  onChange={(e) =>
                    onChange(
                      e.target.value === "" ? null : Number(e.target.value),
                    )
                  }
                />
              </ResearchField>
            )}
          </div>
        ) : item.type === "ranking" ? (
          <div>
            <p>
              Ordena las alternativas y confirma el orden. No se registra una
              respuesta hasta confirmarlo.
            </p>
            <ol>
              {rank.map((id, j) => (
                <li key={id}>
                  <div className={styles.toolbar}>
                    <span>{options.find((o) => o.id === id)?.label}</span>
                    <button
                      className={styles.secondary}
                      type="button"
                      disabled={j === 0}
                      aria-label={
                        "Subir " + options.find((o) => o.id === id)?.label
                      }
                      onClick={() => {
                        const next = [...rank];
                        [next[j - 1], next[j]] = [next[j], next[j - 1]];
                        setPendingOrder(next);
                      }}
                    >
                      Subir
                    </button>
                    <button
                      className={styles.secondary}
                      type="button"
                      disabled={j === rank.length - 1}
                      aria-label={
                        "Bajar " + options.find((o) => o.id === id)?.label
                      }
                      onClick={() => {
                        const next = [...rank];
                        [next[j + 1], next[j]] = [next[j], next[j + 1]];
                        setPendingOrder(next);
                      }}
                    >
                      Bajar
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            <button
              className={styles.button}
              type="button"
              onClick={() => {
                onChange([...rank]);
                setPendingOrder(null);
              }}
            >
              Registrar este orden
            </button>
            <p role="status">
              {Array.isArray(value) && pendingOrder === null
                ? "Orden registrado."
                : "Orden pendiente de confirmación."}
            </p>
          </div>
        ) : (
          <div className={styles.options}>
            {options.map((option) =>
              item.type === "multiple" ? (
                <label className={styles.option} key={option.id}>
                  <input
                    type="checkbox"
                    checked={Array.isArray(value) && value.includes(option.id)}
                    onChange={(e) => {
                      const selected = Array.isArray(value) ? value : [],
                        next = e.target.checked
                          ? [...selected, option.id]
                          : selected.filter((id) => id !== option.id);
                      onChange(next.length ? next : null);
                    }}
                  />
                  <span>{option.label}</span>
                </label>
              ) : (
                radio(
                  option,
                  item.type === "likert" ? option.value! : option.id,
                )
              ),
            )}
          </div>
        )}
      </fieldset>
    </div>
  );
}
