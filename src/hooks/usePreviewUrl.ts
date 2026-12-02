"use client";

import { useEffect, useState } from "react";

/**
 * Creates an object URL for `file` and revokes it when the file is replaced
 * or cleared (close/submit set it to null) and on unmount.
 */
export function usePreviewUrl(file: Blob | null | undefined): string | null {
  const [entry, setEntry] = useState<{ file: Blob; url: string } | null>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    // Deferred so state is not set synchronously in the effect body.
    const timer = setTimeout(() => setEntry({ file, url }), 0);
    return () => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
    };
  }, [file]);

  return file && entry && entry.file === file ? entry.url : null;
}
