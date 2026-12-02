"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Coord } from "@/lib/types";

export type LocateStatus = "idle" | "locating" | "found" | "denied" | "unavailable";

export interface UseLocate {
  status: LocateStatus;
  /** Device position, GeoJSON order [lng, lat]. Null until found. */
  position: Coord | null;
  denied: boolean;
  unavailable: boolean;
  /** Requests the position once. Never throws. */
  locate: () => void;
}

const OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 };

/**
 * One-shot device location request. Failure is reported through `denied` or
 * `unavailable`; nothing is thrown (Requirements 26.1, 26.5, 26.7).
 */
export function useLocate(): UseLocate {
  const [status, setStatus] = useState<LocateStatus>("idle");
  const [position, setPosition] = useState<Coord | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const locate = useCallback(() => {
    try {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setStatus("unavailable");
        return;
      }
      setStatus("locating");
      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (!mounted.current) return;
          const { longitude, latitude } = p.coords;
          if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
            setStatus("unavailable");
            return;
          }
          setPosition([longitude, latitude]);
          setStatus("found");
        },
        (err) => {
          if (!mounted.current) return;
          setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
        },
        OPTIONS,
      );
    } catch {
      setStatus("unavailable");
    }
  }, []);

  return {
    status,
    position,
    denied: status === "denied",
    unavailable: status === "unavailable",
    locate,
  };
}
