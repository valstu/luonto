import { useEffect, useState } from "react"

const STORAGE_KEY = "fal_api_key"

export function getKey(): string | undefined {
  if (typeof window === "undefined") return undefined
  return window.localStorage.getItem(STORAGE_KEY) ?? undefined
}

export function setKey(value: string) {
  window.localStorage.setItem(STORAGE_KEY, value)
  window.dispatchEvent(new Event("fal-key-change"))
}

export function clearKey() {
  window.localStorage.removeItem(STORAGE_KEY)
  window.dispatchEvent(new Event("fal-key-change"))
}

export function useApiKey(): [string | undefined, (k: string) => void, () => void] {
  const [key, setLocal] = useState<string | undefined>(undefined)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setLocal(getKey())
    setHydrated(true)
    const onChange = () => setLocal(getKey())
    window.addEventListener("fal-key-change", onChange)
    window.addEventListener("storage", onChange)
    return () => {
      window.removeEventListener("fal-key-change", onChange)
      window.removeEventListener("storage", onChange)
    }
  }, [])

  return [hydrated ? key : undefined, setKey, clearKey]
}
