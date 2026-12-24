"use client";
export function saveResearchFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function formatResearchNumber(
  value: number | null | undefined,
  digits = 2,
) {
  return value === null || value === undefined
    ? "No estimable"
    : new Intl.NumberFormat("es-MX", { maximumFractionDigits: digits }).format(
        value,
      );
}
export function researchDate(value: string | null | undefined) {
  return value
    ? new Intl.DateTimeFormat("es-MX", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";
}
