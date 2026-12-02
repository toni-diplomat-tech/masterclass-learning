"use client";

import { useLayoutEffect, useRef } from "react";
import { fitStep } from "./fit";

/**
 * Measures the fit step of the box it is given (`ref`) and sets it as the box's `data-fit`: on mount, when
 * the box changes size (the window does), and once the fonts have loaded. It does not measure again while
 * the box keeps its size, so a Question and its Question Reveal, rendered in the same box, share one step.
 * Remount the box (a `key`) for a new text. The box must clip (`overflow: hidden`) at a fixed height.
 */
export function useFitStep<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const measure = () => {
      const step = fitStep((candidate) => {
        box.dataset.fit = String(candidate);
        return box.scrollHeight <= box.clientHeight;
      });
      box.dataset.fit = String(step);
    };
    measure();

    let width = box.clientWidth;
    let height = box.clientHeight;
    const observer = new ResizeObserver(() => {
      if (box.clientWidth === width && box.clientHeight === height) return;
      width = box.clientWidth;
      height = box.clientHeight;
      measure();
    });
    observer.observe(box);
    let mounted = true;
    void document.fonts.ready.then(() => {
      if (mounted) measure();
    });
    return () => {
      mounted = false;
      observer.disconnect();
    };
  }, []);

  return ref;
}
