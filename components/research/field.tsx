"use client";
import {
  Children,
  cloneElement,
  isValidElement,
  useId,
  type ReactNode,
  type ReactElement,
} from "react";
/** Mantiene fuera del label los valores de textarea y las opciones del select.
 * Así el nombre accesible es estable y no incluye la respuesta del usuario. */
export function ResearchField({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const id = useId(),
    parts = Children.toArray(children),
    title = parts.filter((p) => typeof p === "string" || typeof p === "number");
  return (
    <div className={className}>
      <label htmlFor={id}>{title}</label>
      {parts
        .filter((p) => typeof p !== "string" && typeof p !== "number")
        .map((part, index) =>
          isValidElement(part) &&
          typeof part.type === "string" &&
          ["input", "select", "textarea"].includes(part.type)
            ? cloneElement(part as ReactElement<{ id?: string }>, {
                id,
                key: index,
              })
            : part,
        )}
    </div>
  );
}
