import { useLayoutEffect, useRef } from "react";

// Lets long-lived callbacks (speech events, stream readers) read the newest
// props without re-subscribing on every render.
export const useLatestRef = <Value>(value: Value) => {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
};
