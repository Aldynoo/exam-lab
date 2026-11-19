"use client";

import { useEffect, useId, useRef } from "react";

type UniverSheetProps = {
  initialData?: Record<string, unknown> | null;
  readOnly?: boolean;
  onChange?: (workbook: Record<string, unknown>) => void;
  className?: string;
};

export default function UniverSheet({
  initialData,
  readOnly = false,
  onChange,
  className,
}: UniverSheetProps) {
  const containerId = useId().replace(/:/g, "");
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const initialRef = useRef(initialData);
  const readOnlyRef = useRef(readOnly);

  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    async function boot() {
      const { createUniver, LocaleType } = await import("@univerjs/presets");
      const { UniverSheetsCorePreset } = await import(
        "@univerjs/preset-sheets-core"
      );
      const SheetsCoreEnUS = (
        await import("@univerjs/preset-sheets-core/locales/en-US")
      ).default;
      await import("@univerjs/preset-sheets-core/lib/index.css");

      if (cancelled) return;

      const { univerAPI } = createUniver({
        locale: LocaleType.EN_US,
        locales: {
          [LocaleType.EN_US]: SheetsCoreEnUS,
        },
        presets: [
          UniverSheetsCorePreset({
            container: containerId,
          }),
        ],
      });

      const workbookData =
        initialRef.current && Object.keys(initialRef.current).length > 0
          ? initialRef.current
          : { name: "Workbook" };

      const workbook = univerAPI.createWorkbook(workbookData);

      const save = (): Record<string, unknown> => {
        try {
          return workbook.save() as unknown as Record<string, unknown>;
        } catch {
          return workbookData as Record<string, unknown>;
        }
      };

      const interval = window.setInterval(() => {
        if (!onChangeRef.current || readOnlyRef.current) return;
        onChangeRef.current(save());
      }, 2500);

      cleanup = () => {
        window.clearInterval(interval);
        try {
          const api = univerAPI as { dispose?: () => void };
          api.dispose?.();
        } catch {
          /* ignore */
        }
      };
    }

    void boot();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [containerId]);

  return (
    <div
      className={className}
      style={{ height: "100%", width: "100%", minHeight: 420 }}
    >
      <div id={containerId} style={{ height: "100%", width: "100%" }} />
    </div>
  );
}
