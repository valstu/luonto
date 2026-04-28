import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { Loader2Icon, SparklesIcon, WandSparklesIcon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"

import { ApiKeyDialog, ApiKeyGate } from "@/components/api-key-gate"
import { ImageDropzone } from "@/components/image-dropzone"
import { AspectRatioPicker } from "@/components/aspect-ratio-picker"
import { PositionStage } from "@/components/position-stage"
import { ResultView } from "@/components/result-view"

import { useApiKey } from "@/lib/key-store"
import { ASPECT_RATIOS, type AspectRatio, type Placement } from "@/lib/mask"
import { renderComposite, renderMask } from "@/lib/mask"
import {
  EDIT_MODELS,
  editImage,
  removeBackground,
  uploadBlob,
  type EditModel,
  type FalImage,
} from "@/lib/fal"

export const Route = createFileRoute("/")({
  component: App,
  ssr: false,
})

type Stage = "upload" | "removing" | "position" | "generating" | "result"

function App() {
  const [apiKey, saveKey, clearKey] = useApiKey()
  const [stage, setStage] = useState<Stage>("upload")
  const [sourcePreview, setSourcePreview] = useState<string | null>(null)
  const [cutout, setCutout] = useState<FalImage | null>(null)
  const [aspect, setAspect] = useState<AspectRatio>(ASPECT_RATIOS[0])
  const [placement, setPlacement] = useState<Placement | null>(null)
  const [prompt, setPrompt] = useState(
    "a sunlit modern living room with soft natural light, hardwood floor, plants in the corner, photorealistic"
  )
  const [quality, setQuality] = useState<"low" | "medium" | "high">("high")
  const [numImages, setNumImages] = useState(1)
  const [model, setModel] = useState<EditModel>("gpt-image-2")
  const [results, setResults] = useState<ReadonlyArray<FalImage>>([])
  const placementRef = useRef<Placement | null>(null)

  useEffect(() => {
    placementRef.current = placement
  }, [placement])

  useEffect(() => {
    return () => {
      if (sourcePreview) URL.revokeObjectURL(sourcePreview)
    }
  }, [sourcePreview])

  const onFile = useCallback(async (file: File) => {
    setSourcePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
    setCutout(null)
    setResults([])
    setStage("removing")
    try {
      const img = await removeBackground(file)
      setCutout(img)
      setStage("position")
    } catch (err) {
      console.error(err)
      toast.error("Background removal failed", { description: errorMessage(err) })
      setStage("upload")
    }
  }, [])

  const onGenerate = useCallback(async () => {
    if (!cutout || !placementRef.current) return
    setStage("generating")
    try {
      const composite = await renderComposite(cutout.url, placementRef.current, aspect)
      const compositeUrl = await uploadBlob(composite, "composite.png")
      let maskUrl: string | undefined
      if (model === "gpt-image-2") {
        const mask = await renderMask(cutout.url, placementRef.current, aspect)
        maskUrl = await uploadBlob(mask, "mask.png")
      }
      const images = await editImage({
        model,
        prompt: prompt.trim(),
        imageUrl: compositeUrl,
        maskUrl,
        aspect,
        quality,
        numImages,
      })
      setResults(images)
      setStage("result")
    } catch (err) {
      console.error(err)
      toast.error("Generation failed", { description: errorMessage(err) })
      setStage("position")
    }
  }, [cutout, aspect, prompt, quality, numImages, model])

  const onRestart = useCallback(() => {
    if (sourcePreview) URL.revokeObjectURL(sourcePreview)
    setSourcePreview(null)
    setCutout(null)
    setResults([])
    setStage("upload")
  }, [sourcePreview])

  if (apiKey === undefined && typeof window !== "undefined") {
    if (!localStorage.getItem("fal_api_key")) return <ApiKeyGate onSave={saveKey} />
  }
  if (!apiKey) return <ApiKeyGate onSave={saveKey} />

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <SparklesIcon className="size-5" />
          <span className="font-heading font-medium">Luonto</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            furniture cutouts in any scene
          </span>
        </div>
        <ApiKeyDialog currentKey={apiKey} onSave={saveKey} onClear={clearKey} />
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4">
        <UploadCard
          stage={stage}
          sourcePreview={sourcePreview}
          cutout={cutout}
          onFile={onFile}
          onReset={onRestart}
        />

        {(stage === "position" || stage === "generating" || stage === "result") && cutout && (
          <ComposeCard
            stage={stage}
            cutoutUrl={cutout.url}
            aspect={aspect}
            onAspect={setAspect}
            onPlacement={setPlacement}
            prompt={prompt}
            onPrompt={setPrompt}
            quality={quality}
            onQuality={setQuality}
            numImages={numImages}
            onNumImages={setNumImages}
            model={model}
            onModel={setModel}
            onGenerate={onGenerate}
          />
        )}

        {stage === "result" && results.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Results</CardTitle>
              <CardDescription>
                Generated by {EDIT_MODELS.find((m) => m.id === model)?.label}. Hover an image to download.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResultView
                images={results}
                onTweak={() => setStage("position")}
                onRestart={onRestart}
              />
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}

function UploadCard({
  stage,
  sourcePreview,
  cutout,
  onFile,
  onReset,
}: {
  stage: Stage
  sourcePreview: string | null
  cutout: FalImage | null
  onFile: (file: File) => void
  onReset: () => void
}) {
  const removing = stage === "removing"
  return (
    <Card>
      <CardHeader>
        <CardTitle>1. Upload a furniture photo</CardTitle>
        <CardDescription>
          We&apos;ll remove the background using fal-ai/birefnet/v2 (General Use Heavy — best for
          objects).
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {!sourcePreview ? (
          <ImageDropzone onFile={onFile} />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Thumb title="Original" src={sourcePreview} />
            <Thumb
              title="Background removed"
              src={cutout?.url ?? null}
              loading={removing}
              checker={!!cutout}
            />
          </div>
        )}
        {sourcePreview && (
          <div>
            <Button variant="outline" size="sm" onClick={onReset}>
              <XIcon data-icon="inline-start" /> Use a different photo
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function Thumb({
  title,
  src,
  loading,
  checker,
}: {
  title: string
  src: string | null
  loading?: boolean
  checker?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-xs text-muted-foreground">{title}</div>
      <div
        className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-lg border border-border"
        style={
          checker
            ? {
                backgroundImage:
                  "repeating-conic-gradient(var(--muted) 0% 25%, transparent 0% 50%) 50% / 12px 12px",
              }
            : undefined
        }
      >
        {src ? (
          <img src={src} alt={title} className="size-full object-contain" />
        ) : loading ? (
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" /> Removing background…
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
      </div>
    </div>
  )
}

function ComposeCard({
  stage,
  cutoutUrl,
  aspect,
  onAspect,
  onPlacement,
  prompt,
  onPrompt,
  quality,
  onQuality,
  numImages,
  onNumImages,
  model,
  onModel,
  onGenerate,
}: {
  stage: Stage
  cutoutUrl: string
  aspect: AspectRatio
  onAspect: (a: AspectRatio) => void
  onPlacement: (p: Placement) => void
  prompt: string
  onPrompt: (s: string) => void
  quality: "low" | "medium" | "high"
  onQuality: (q: "low" | "medium" | "high") => void
  numImages: number
  onNumImages: (n: number) => void
  model: EditModel
  onModel: (m: EditModel) => void
  onGenerate: () => void
}) {
  const generating = stage === "generating"
  const handlePlacement = useMemo(() => onPlacement, [onPlacement])
  const modelInfo = EDIT_MODELS.find((m) => m.id === model)
  return (
    <Card>
      <CardHeader>
        <CardTitle>2. Position &amp; describe the scene</CardTitle>
        <CardDescription>
          Pick an aspect ratio, drag and resize the cutout where you want it, then prompt the
          surrounding scene.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label>Aspect ratio</Label>
          <AspectRatioPicker value={aspect.id} onChange={onAspect} />
        </div>

        <PositionStage
          cutoutUrl={cutoutUrl}
          aspect={aspect}
          onChange={handlePlacement}
        />

        <div className="flex flex-col gap-2">
          <Label htmlFor="prompt">Scene prompt</Label>
          <Textarea
            id="prompt"
            value={prompt}
            onChange={(e) => onPrompt(e.target.value)}
            rows={3}
            placeholder="modern minimalist living room, soft window light…"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="model">Model</Label>
            <Select value={model} onValueChange={(v) => onModel(v as EditModel)}>
              <SelectTrigger id="model">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EDIT_MODELS.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {modelInfo && (
              <p className="text-xs text-muted-foreground">{modelInfo.description}</p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="quality">Quality</Label>
            <Select value={quality} onValueChange={(v) => onQuality(v as typeof quality)}>
              <SelectTrigger id="quality">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low (fastest)</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High (best)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="num">Variants: {numImages}</Label>
            <Slider
              id="num"
              min={1}
              max={4}
              step={1}
              value={numImages}
              onValueChange={(v) => onNumImages(typeof v === "number" ? v : (v[0] ?? 1))}
            />
          </div>
        </div>

        <div>
          <Button onClick={onGenerate} disabled={generating || !prompt.trim()}>
            {generating ? (
              <>
                <Loader2Icon data-icon="inline-start" className="animate-spin" /> Generating…
              </>
            ) : (
              <>
                <WandSparklesIcon data-icon="inline-start" /> Generate {numImages > 1 ? `${numImages} images` : "image"}
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  return String(err)
}
