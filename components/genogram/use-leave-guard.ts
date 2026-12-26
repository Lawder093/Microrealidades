"use client";
import { useEffect, useRef } from "react";

export const leaveMessage =
  "Hay cambios sin guardar como JSON. Si sales, se perderán. ¿Quieres salir de todas formas?";

/** Solo interviene en la navegación; nunca persiste ni transmite el documento. */
export function useLeaveGuard(dirty: boolean) {
  const state = useRef({
    dirty,
    installed: false,
    skipPop: false,
    authorized: false,
  });
  useEffect(() => {
    state.current.dirty = dirty;
    state.current.authorized = false;
    if (dirty && !state.current.installed) {
      // Entrada de navegación sin contenido familiar. Evita que App Router
      // desmonte el editor antes de confirmar una pulsación de Atrás.
      history.pushState(
        { ...history.state, __microGenogramNavigation: true },
        "",
        location.href,
      );
      state.current.installed = true;
    }
  }, [dirty]);
  useEffect(() => {
    const originalUrl = location.href;
    let originalState = { ...history.state };
    const unload = (event: BeforeUnloadEvent) => {
      if (!state.current.dirty || state.current.authorized) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const click = (event: MouseEvent) => {
      if (
        !state.current.dirty ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>(
        "a[href]",
      );
      if (!link || link.download || link.target === "_blank") return;
      const next = new URL(link.href, location.href);
      if (
        ["blob:", "data:", "mailto:", "tel:"].includes(next.protocol) ||
        (next.origin === location.origin &&
          next.pathname === location.pathname &&
          next.search === location.search)
      )
        return;
      if (!window.confirm(leaveMessage)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else state.current.authorized = true;
    };
    const pop = (event: PopStateEvent) => {
      if (!state.current.installed) return;
      if (state.current.skipPop) {
        state.current.skipPop = false;
        return;
      }
      const original = new URL(originalUrl);
      const samePage =
        location.pathname === original.pathname &&
        location.search === original.search;
      if (samePage && history.state?.__microGenogramNavigation) return;
      if (state.current.dirty && !window.confirm(leaveMessage)) {
        event.stopImmediatePropagation();
        history.pushState(
          { ...originalState, __microGenogramNavigation: true },
          "",
          originalUrl,
        );
      } else {
        state.current.authorized = true;
        if (samePage) {
          state.current.skipPop = true;
          history.back();
        }
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", pop, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", pop, true);
      if (
        history.state?.__microGenogramNavigation &&
        location.pathname === new URL(originalUrl).pathname
      ) {
        originalState = { ...history.state };
        delete originalState.__microGenogramNavigation;
        history.replaceState(originalState, "", location.href);
      }
    };
  }, []);
}
