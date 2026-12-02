"use client";

import { useCallback, useEffect, useState } from "react";
import type { FieldReportMeta } from "../lib/reports";
import { getReportRepository } from "../services/report-repository";

export interface StoredFieldReport {
  meta: FieldReportMeta;
  media?: Blob;
}

export interface UseReportsResult {
  reports: StoredFieldReport[];
  loading: boolean;
  reload: () => void;
}

/** Loads reports on start and reloads whenever the repository changes. */
export function useReports(): UseReportsResult {
  const [reports, setReports] = useState<StoredFieldReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    getReportRepository()
      .list()
      .then((rows) => {
        if (cancelled) return;
        setReports(rows);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setReports([]);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  useEffect(() => getReportRepository().subscribe(reload), [reload]);

  return { reports, loading, reload };
}
