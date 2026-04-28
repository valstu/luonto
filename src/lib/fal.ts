import { fal } from "@fal-ai/client"
import { getKey } from "./key-store"
import type { AspectRatio } from "./mask"

let configured = false

export function ensureFalConfigured() {
  if (configured) return
  fal.config({
    proxyUrl: "/api/fal/proxy",
    requestMiddleware: async (request) => {
      const key = getKey()
      const headers = { ...(request.headers ?? {}) } as Record<string, string>
      if (key) headers["x-fal-key"] = key
      return { ...request, headers }
    },
  })
  configured = true
}

export type FalImage = {
  url: string
  width: number
  height: number
  content_type?: string
}

export async function removeBackground(file: File | Blob): Promise<FalImage> {
  ensureFalConfigured()
  const result = await fal.subscribe("fal-ai/birefnet/v2", {
    input: {
      image_url: file,
      model: "General Use (Heavy)",
      operating_resolution: "2048x2048",
      output_format: "png",
      refine_foreground: true,
    },
    logs: false,
  })
  const data = result.data as { image: FalImage }
  return data.image
}

export type EditModel = "gpt-image-2" | "nano-banana-2"

export const EDIT_MODELS: ReadonlyArray<{
  id: EditModel
  label: string
  description: string
  supportsMask: boolean
}> = [
  {
    id: "gpt-image-2",
    label: "GPT Image 2",
    description: "Mask-precise. The product silhouette is preserved exactly via mask.",
    supportsMask: true,
  },
  {
    id: "nano-banana-2",
    label: "Nano Banana 2",
    description: "No mask support. Preservation is prompted only — fast and high quality but may slightly alter the product.",
    supportsMask: false,
  },
]

export type EditArgs = {
  model: EditModel
  prompt: string
  imageUrl: string
  maskUrl?: string
  aspect: AspectRatio
  quality: "low" | "medium" | "high"
  numImages: number
}

export async function editImage(args: EditArgs): Promise<FalImage[]> {
  ensureFalConfigured()
  if (args.model === "nano-banana-2") return editWithNanoBanana(args)
  return editWithGptImage2(args)
}

async function editWithGptImage2(args: EditArgs): Promise<FalImage[]> {
  if (!args.maskUrl) throw new Error("GPT Image 2 requires a mask")
  const result = await fal.subscribe("openai/gpt-image-2/edit", {
    input: {
      prompt: buildMaskPrompt(args.prompt),
      image_urls: [args.imageUrl],
      mask_url: args.maskUrl,
      image_size: args.aspect.falSize,
      quality: args.quality,
      num_images: args.numImages,
      output_format: "png",
    },
    logs: false,
  })
  const data = result.data as { images: Array<FalImage> }
  return data.images
}

async function editWithNanoBanana(args: EditArgs): Promise<FalImage[]> {
  const result = await fal.subscribe("fal-ai/nano-banana-2/edit", {
    input: {
      prompt: buildPromptOnlyPreservePrompt(args.prompt),
      image_urls: [args.imageUrl],
      aspect_ratio: args.aspect.nanoAspect,
      resolution: args.quality === "low" ? "0.5K" : args.quality === "high" ? "2K" : "1K",
      thinking_level: args.quality === "high" ? "high" : "minimal",
      num_images: args.numImages,
      output_format: "png",
    },
    logs: false,
  })
  const data = result.data as { images: Array<FalImage> }
  return data.images
}

function buildMaskPrompt(userPrompt: string): string {
  const scene = userPrompt.trim()
  return [
    `Change: generate the surrounding scene only — ${scene}.`,
    "Preserve: the furniture / product in the input image exactly — its geometry, proportions, silhouette, materials, colors, textures, label text, logos, edge sharpness, and the existing shadows and highlights on its surface. Do not redraw, restyle, recolor, reshape, relight, retexture, or move it.",
    "Only modify the area outside the product. Match the new scene's lighting direction and color temperature to the lighting already on the product so it feels naturally placed.",
  ].join("\n\n")
}

function buildPromptOnlyPreservePrompt(userPrompt: string): string {
  const scene = userPrompt.trim()
  return [
    "The input image shows a furniture / product placed on a plain white background at a specific position and scale. Use the input image as-is.",
    `Generate a new image where the EXISTING product from the input is kept identical — same object, same geometry, same proportions, same silhouette, same materials, same colors, same textures, same label text and logos, same edge sharpness, same surface shadows and highlights. Do not replace it, swap it, restyle it, recolor it, reshape it, or substitute a different item.`,
    "Keep the product in approximately the same position and scale within the frame as in the input.",
    `Replace ONLY the white background with: ${scene}.`,
    "Match the new scene's lighting direction and color temperature to the existing lighting on the product so it feels naturally placed. Do not add, remove, or duplicate the product.",
  ].join("\n\n")
}

export async function uploadBlob(blob: Blob, fileName: string): Promise<string> {
  ensureFalConfigured()
  const file = new File([blob], fileName, { type: blob.type || "application/octet-stream" })
  return await fal.storage.upload(file)
}
