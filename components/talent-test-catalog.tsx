"use client";

import { useEffect, useRef, useState } from "react";
import { talentCatalogPresentation, type TalentCatalogPresentation } from "@/lib/talent-catalog";
import type { PsychometricTest } from "@/lib/psychometric-battery-public";
import styles from "./talent-test-catalog.module.css";

function TestPreview({ test, onClose, opener }: { test: TalentCatalogPresentation; onClose: () => void; opener: HTMLButtonElement | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector("button")?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { dialog?.close(); document.body.style.overflow = overflow; opener?.focus(); };
  }, [opener]);
  return <dialog ref={ref} className={styles.dialog} aria-labelledby="talent-preview-title" aria-describedby="talent-preview-description" onKeyDown={event => { if (event.key === "Tab") { event.preventDefault(); ref.current?.querySelector("button")?.focus(); } }} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <header className={styles.previewHeader}><div><p className="section-label">Microtalento · Vista previa</p><h2 id="talent-preview-title">{test.name}</h2></div><button type="button" onClick={onClose} autoFocus>Cerrar vista previa</button></header>
    <p id="talent-preview-description" className={styles.previewDescription}>{test.description}</p>
    {/* Archivo estático: abrirlo no inicia una aplicación ni registra respuestas. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className={styles.previewImage} src={test.image} alt={`Captura de una pregunta y sus opciones en ${test.name}`} width={1100} height={500} decoding="async" />
    <p className={styles.note}>Captura de demostración de la interfaz del candidato. Vista exclusivamente informativa.</p>
  </dialog>;
}

export function TalentTestCatalog({ tests, selectedIds, onToggle, timeLimit }: { tests: PsychometricTest[]; selectedIds: string[]; onToggle: (id: string) => void; timeLimit: (id: string) => number }) {
  const [preview, setPreview] = useState<{ test: TalentCatalogPresentation; opener: HTMLButtonElement } | null>(null);
  return <section className={styles.catalog} aria-labelledby="talent-catalog-title">
    <p className="section-label">Banco configurable</p>
    <h4 id="talent-catalog-title">{selectedIds.length} pruebas seleccionadas · {tests.filter(test => selectedIds.includes(test.id)).reduce((total, test) => total + test.itemIds.length, 0)} ítems</h4>
    <p>Conoce cada prueba antes de incorporarla a tu batería. Los resultados son descriptivos y requieren revisión profesional.</p>
    <div className={styles.grid}>
      {talentCatalogPresentation.map((presentation, index) => {
        const test = tests.find(entry => entry.id === presentation.id);
        if (!test) return null;
        return <article key={test.id} className={styles.card} data-test-id={test.id} aria-labelledby={`catalog-${test.id}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.thumbnail} src={presentation.image} alt={`Interfaz de ${presentation.name}: pregunta y opciones de respuesta`} width={1100} height={500} loading="lazy" decoding="async" />
          <div className={styles.content}>
            <span className={styles.number}>{String(index + 1).padStart(2, "0")} · Microtalento</span>
            <h5 id={`catalog-${test.id}`}>{presentation.name}</h5>
            <p className={styles.description}>{presentation.description}</p>
            <div className={styles.facts}><span>{test.itemIds.length} reactivos</span><span>Límite configurado: {Math.ceil(timeLimit(test.id) / 60)} min</span></div>
            <button className={styles.previewButton} type="button" aria-haspopup="dialog" aria-label={`Vista previa de ${presentation.name}`} onClick={event => { setPreview({ test: presentation, opener: event.currentTarget }); }}>Vista previa</button>
            <label className={`super-battery-test-toggle ${styles.selection}`}><input type="checkbox" checked={selectedIds.includes(test.id)} onChange={() => onToggle(test.id)} aria-label={`Incluir ${presentation.name} en la batería`} /><span>{selectedIds.includes(test.id) ? "Incluida en la batería" : "Agregar a la batería"}</span></label>
          </div>
        </article>;
      })}
    </div>
    <p className={styles.note}>El límite configurado es un tiempo de aplicación, no una estimación validada de duración. Las vistas previas no inician evaluaciones.</p>
    {preview && <TestPreview opener={preview.opener} test={preview.test} onClose={() => setPreview(null)} />}
  </section>;
}
