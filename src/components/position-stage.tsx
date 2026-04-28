import { useEffect, useRef, useState } from "react"
import { Rnd } from "react-rnd"
import type { AspectRatio, Placement } from "@/lib/mask"
import { cn } from "@/lib/utils"

const CHECKER =
  "repeating-conic-gradient(var(--muted) 0% 25%, transparent 0% 50%) 50% / 16px 16px"

type Box = { x: number; y: number; width: number; height: number }

export function PositionStage({
  cutoutUrl,
  aspect,
  onChange,
  className,
}: {
  cutoutUrl: string
  aspect: AspectRatio
  onChange: (placement: Placement) => void
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<{ w: number; h: number }>({ w: 0, h: 0 })
  const [box, setBox] = useState<Box | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      setStage({ w: rect.width, h: rect.height })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [aspect.id])

  useEffect(() => {
    if (stage.w === 0 || stage.h === 0) return
    fitToImage(cutoutUrl, stage, setBox)
  }, [cutoutUrl, stage.w, stage.h])

  useEffect(() => {
    if (!box || stage.w === 0) return
    onChange({
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      stageWidth: stage.w,
      stageHeight: stage.h,
    })
  }, [box, stage.w, stage.h, onChange])

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full overflow-hidden rounded-xl border border-border bg-background",
        className
      )}
      style={{
        aspectRatio: `${aspect.width} / ${aspect.height}`,
        backgroundImage: CHECKER,
      }}
    >
      {box && (
        <Rnd
          size={{ width: box.width, height: box.height }}
          position={{ x: box.x, y: box.y }}
          bounds="parent"
          lockAspectRatio
          onDragStop={(_e, d) => setBox({ ...box, x: d.x, y: d.y })}
          onResizeStop={(_e, _dir, ref, _delta, position) =>
            setBox({
              x: position.x,
              y: position.y,
              width: ref.offsetWidth,
              height: ref.offsetHeight,
            })
          }
          className="ring-1 ring-foreground/20 hover:ring-foreground/40"
        >
          <img
            src={cutoutUrl}
            alt="Cutout"
            draggable={false}
            className="pointer-events-none size-full object-contain select-none"
          />
        </Rnd>
      )}
    </div>
  )
}

function fitToImage(
  url: string,
  stage: { w: number; h: number },
  setBox: (b: Box) => void
) {
  const img = new Image()
  img.onload = () => {
    const ar = img.naturalWidth / img.naturalHeight
    const targetW = stage.w * 0.7
    const targetH = targetW / ar
    let w = targetW
    let h = targetH
    if (h > stage.h * 0.85) {
      h = stage.h * 0.85
      w = h * ar
    }
    setBox({
      x: Math.round((stage.w - w) / 2),
      y: Math.round((stage.h - h) / 2),
      width: Math.round(w),
      height: Math.round(h),
    })
  }
  img.src = url
}
