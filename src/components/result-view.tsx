import { DownloadIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FalImage } from "@/lib/fal"

export function ResultView({
  images,
  onTweak,
  onRestart,
}: {
  images: ReadonlyArray<FalImage>
  onTweak: () => void
  onRestart: () => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className={images.length === 1 ? "" : "grid grid-cols-1 gap-3 sm:grid-cols-2"}>
        {images.map((img, i) => (
          <ResultImage key={img.url + i} img={img} index={i} />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onTweak}>
          Tweak position
        </Button>
        <Button variant="outline" onClick={onRestart}>
          Start over
        </Button>
      </div>
    </div>
  )
}

function ResultImage({ img, index }: { img: FalImage; index: number }) {
  const download = async () => {
    const res = await fetch(img.url)
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `luonto-${Date.now()}-${index + 1}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="group relative overflow-hidden rounded-xl border border-border bg-muted">
      <img src={img.url} alt={`Result ${index + 1}`} className="block w-full" />
      <Button
        size="sm"
        variant="secondary"
        onClick={download}
        className="absolute right-2 bottom-2 opacity-0 transition-opacity group-hover:opacity-100"
      >
        <DownloadIcon data-icon="inline-start" /> Download
      </Button>
    </div>
  )
}
