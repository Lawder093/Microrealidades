import { createElement } from "react";
import type { Primitive, Scene } from "@/lib/genogram/drawing";
export function Drawing({ items }: { items: Primitive[] }) {
  return (
    <>
      {items.map((p, i) =>
        createElement(p.tag, { ...p.attrs, key: i }, p.text),
      )}
    </>
  );
}
export function ScenePreview({
  scene,
  label,
}: {
  scene: Scene;
  label: string;
}) {
  return (
    <svg
      viewBox={`${scene.box.x} ${scene.box.y} ${scene.box.width} ${scene.box.height}`}
      width="100%"
      role="img"
      aria-label={label}
    >
      <Drawing items={scene.primitives} />
    </svg>
  );
}
