import { useCallback, useRef, useState } from "react"
import { ImagePlusIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function ImageDropzone({
  onFile,
  className,
}: {
  onFile: (file: File) => void
  className?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return
      const file = files[0]
      if (!file.type.startsWith("image/")) return
      onFile(file)
    },
    [onFile]
  )

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        handleFiles(e.dataTransfer.files)
      }}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-6 py-12 text-sm text-muted-foreground transition-colors hover:bg-muted/50",
        over && "border-foreground/40 bg-muted/60 text-foreground",
        className
      )}
    >
      <ImagePlusIcon className="size-6" />
      <span>
        <span className="font-medium text-foreground">Click to upload</span> or drag a
        furniture photo here
      </span>
      <span className="text-xs">PNG / JPG / WebP up to ~20 MB</span>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </button>
  )
}
