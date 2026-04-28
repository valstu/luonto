import { useState } from "react"
import { KeyRoundIcon } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

export function ApiKeyGate({ onSave }: { onSave: (key: string) => void }) {
  const [value, setValue] = useState("")
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (value.trim()) onSave(value.trim())
  }
  return (
    <div className="grid min-h-svh place-items-center px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRoundIcon className="size-4" /> Enter your fal.ai API key
          </CardTitle>
          <CardDescription>
            Stored only in this browser. Get one at{" "}
            <a
              href="https://fal.ai/dashboard/keys"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-3 hover:text-foreground"
            >
              fal.ai/dashboard/keys
            </a>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3" onSubmit={submit}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="fal-key">API key</Label>
              <Input
                id="fal-key"
                type="password"
                placeholder="key_..."
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoFocus
              />
            </div>
            <Button type="submit" disabled={!value.trim()}>
              Save and continue
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export function ApiKeyDialog({
  currentKey,
  onSave,
  onClear,
}: {
  currentKey: string | undefined
  onSave: (key: string) => void
  onClear: () => void
}) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState("")
  const masked = currentKey ? `${currentKey.slice(0, 4)}…${currentKey.slice(-4)}` : "—"
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (value.trim()) {
      onSave(value.trim())
      setValue("")
      setOpen(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="ghost" size="icon-sm" aria-label="API key settings">
            <KeyRoundIcon />
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>fal.ai API key</DialogTitle>
          <DialogDescription>
            Currently: <span className="font-mono">{masked}</span>. Replace it below or sign out.
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-2" onSubmit={submit}>
          <Label htmlFor="fal-key-edit">New key</Label>
          <Input
            id="fal-key-edit"
            type="password"
            placeholder="key_..."
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </form>
        <DialogFooter>
          <Button
            variant="destructive"
            onClick={() => {
              onClear()
              setOpen(false)
            }}
          >
            Sign out
          </Button>
          <Button type="submit" onClick={submit} disabled={!value.trim()}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
