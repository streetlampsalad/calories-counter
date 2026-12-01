"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  count: number;
  onCancel: () => void;
  onAdd: () => void;
};

// The bottom of the picker while picking several Foods (spec 228): leave, or add what is picked.
export function PickSeveralBar({ count, onCancel, onAdd }: Props) {
  return (
    <div
      role="toolbar"
      aria-label="Add several foods"
      className="flex shrink-0 items-center gap-2 border-t bg-popover pt-3"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Cancel selection"
        className="size-11 shrink-0"
        onClick={onCancel}
      >
        <X aria-hidden="true" />
      </Button>
      <Button
        type="button"
        disabled={count === 0}
        onClick={onAdd}
        className="h-12 flex-1 text-base"
      >
        {`Add ${count} ${count === 1 ? "food" : "foods"}`}
      </Button>
    </div>
  );
}
