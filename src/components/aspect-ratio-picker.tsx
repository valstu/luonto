import { ASPECT_RATIOS, type AspectRatio } from "@/lib/mask"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function AspectRatioPicker({
  value,
  onChange,
}: {
  value: AspectRatio["id"]
  onChange: (next: AspectRatio) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {ASPECT_RATIOS.map((r) => {
        const active = r.id === value
        return (
          <Button
            key={r.id}
            variant={active ? "default" : "outline"}
            onClick={() => onChange(r)}
            className="h-auto flex-col items-start gap-1 px-3 py-2"
          >
            <span className="font-medium">{r.id}</span>
            <span className={cn("text-xs", active ? "opacity-80" : "text-muted-foreground")}>
              {r.label}
            </span>
          </Button>
        )
      })}
    </div>
  )
}
