"use client";

import { useEffect, useId, useRef, useState } from "react";

export function InteractiveDemo() {
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let active = true;
    let dispose: (() => void) | undefined;

    import("../lib/cube-demo")
      .then(({ mountCubeDemo }) => {
        if (active) dispose = mountCubeDemo(element);
      })
      .catch(() => {
        if (active) setUnavailable(true);
      });

    return () => {
      active = false;
      dispose?.();
    };
  }, []);

  return (
    <section
      aria-labelledby={titleId}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/70 sm:p-8"
    >
      <h2 id={titleId} className="mb-4 text-xl font-bold text-slate-900">
        3D・サウンドデモ
      </h2>
      <div ref={root} />
      {unavailable && <p role="status">デモを読み込めませんでした。</p>}
    </section>
  );
}
