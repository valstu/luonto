export type Placement = {
  x: number
  y: number
  width: number
  height: number
  stageWidth: number
  stageHeight: number
}

export type NanoAspect = "1:1" | "16:9" | "3:2" | "3:4" | "4:3" | "9:16" | "2:3"

export type AspectRatio = {
  id: "1:1" | "4:3" | "16:9" | "3:2"
  label: string
  width: number
  height: number
  falSize: "square_hd" | "portrait_4_3" | "landscape_16_9" | { width: number; height: number }
  nanoAspect: NanoAspect
}

export const ASPECT_RATIOS: ReadonlyArray<AspectRatio> = [
  { id: "1:1", label: "Square", width: 1024, height: 1024, falSize: "square_hd", nanoAspect: "1:1" },
  { id: "4:3", label: "Portrait 4:3", width: 768, height: 1024, falSize: "portrait_4_3", nanoAspect: "3:4" },
  { id: "16:9", label: "Landscape 16:9", width: 1024, height: 576, falSize: "landscape_16_9", nanoAspect: "16:9" },
  { id: "3:2", label: "Landscape 3:2", width: 1024, height: 688, falSize: { width: 1024, height: 688 }, nanoAspect: "3:2" },
]

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, type = "image/png"): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error("Canvas toBlob returned null"))
    }, type)
  })
}

function scalePlacement(p: Placement, aspect: AspectRatio) {
  const sx = aspect.width / p.stageWidth
  const sy = aspect.height / p.stageHeight
  return {
    x: p.x * sx,
    y: p.y * sy,
    w: p.width * sx,
    h: p.height * sy,
  }
}

export async function renderComposite(
  cutoutUrl: string,
  placement: Placement,
  aspect: AspectRatio
): Promise<Blob> {
  const img = await loadImage(cutoutUrl)
  const canvas = document.createElement("canvas")
  canvas.width = aspect.width
  canvas.height = aspect.height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("2D context unavailable")
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, aspect.width, aspect.height)
  const { x, y, w, h } = scalePlacement(placement, aspect)
  ctx.drawImage(img, x, y, w, h)
  return canvasToBlob(canvas, "image/png")
}

const DILATE_RADIUS = 4
const ALPHA_THRESHOLD = 8

export async function renderMask(
  cutoutUrl: string,
  placement: Placement,
  aspect: AspectRatio
): Promise<Blob> {
  const img = await loadImage(cutoutUrl)
  const work = document.createElement("canvas")
  work.width = aspect.width
  work.height = aspect.height
  const wctx = work.getContext("2d")
  if (!wctx) throw new Error("2D context unavailable")
  const { x, y, w, h } = scalePlacement(placement, aspect)
  wctx.drawImage(img, x, y, w, h)

  const src = wctx.getImageData(0, 0, aspect.width, aspect.height)
  const W = src.width
  const H = src.height
  const opaque = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) {
    opaque[i] = src.data[i * 4 + 3] >= ALPHA_THRESHOLD ? 1 : 0
  }

  const dilated = dilate(opaque, W, H, DILATE_RADIUS)

  const out = document.createElement("canvas")
  out.width = W
  out.height = H
  const octx = out.getContext("2d")
  if (!octx) throw new Error("2D context unavailable")
  const dst = octx.createImageData(W, H)
  for (let i = 0; i < W * H; i++) {
    const isFurniture = dilated[i] === 1
    const v = isFurniture ? 0 : 255
    dst.data[i * 4 + 0] = v
    dst.data[i * 4 + 1] = v
    dst.data[i * 4 + 2] = v
    dst.data[i * 4 + 3] = 255
  }
  octx.putImageData(dst, 0, 0)
  return canvasToBlob(out, "image/png")
}

function dilate(src: Uint8Array, W: number, H: number, r: number): Uint8Array {
  const tmp = new Uint8Array(W * H)
  // horizontal pass
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let v = 0
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx
        if (nx < 0 || nx >= W) continue
        if (src[y * W + nx] === 1) {
          v = 1
          break
        }
      }
      tmp[y * W + x] = v
    }
  }
  // vertical pass
  const out = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let v = 0
      for (let dy = -r; dy <= r; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= H) continue
        if (tmp[ny * W + x] === 1) {
          v = 1
          break
        }
      }
      out[y * W + x] = v
    }
  }
  return out
}
