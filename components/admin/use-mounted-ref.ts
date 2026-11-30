"use client";

import { useEffect, useRef } from "react";

// Dialogs unmount their form on close; a server action that finishes after
// that belongs to a dismissed request and must not update the reopened one.
export const useMountedRef = () => {
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  return isMounted;
};
