# Luonto

Drop a furniture photo, get it placed in a generated scene. Uses [fal.ai](https://fal.ai) for the heavy lifting — `fal-ai/birefnet/v2` to remove the background, and either `openai/gpt-image-2/edit` (mask-precise) or `fal-ai/nano-banana-2/edit` (prompt-only) to fill in the surrounding scene.

You bring your own fal.ai API key. It's stored in your browser's `localStorage` and forwarded through a small built-in server proxy so the key is never put into the page source.

---

## Requirements

- A computer (macOS, Linux, or Windows)
- Node.js **v20 or newer**
- A [fal.ai](https://fal.ai/dashboard/keys) API key

That's it. You don't need a fal.ai account beyond the key, and you don't need any cloud setup — the app runs locally.

---

## 1. Install Node.js

Node.js is the runtime that powers this app. Use the official installer from **<https://nodejs.org>** — that's the canonical source maintained by the Node.js project itself.

1. Open <https://nodejs.org>
2. Download the **LTS** build (it's the green/recommended button) for your OS
3. Run the installer and accept the defaults
4. Open a **new** terminal window so it picks up the updated `PATH`

Verify in the terminal:

```bash
node -v   # should print v20.x.x or newer
npm -v    # should print 10.x or newer
```

### Alternative: OS package managers

If you'd rather install via your OS's package manager — also fine and well-supported:

- **macOS** with [Homebrew](https://brew.sh): `brew install node`
- **Windows** with [winget](https://learn.microsoft.com/en-us/windows/package-manager/winget/): `winget install OpenJS.NodeJS.LTS`
- **Ubuntu / Debian**: follow [NodeSource's official instructions](https://github.com/nodesource/distributions#debian-and-ubuntu-based-distributions)
- **Fedora / RHEL**: follow [NodeSource's official instructions](https://github.com/nodesource/distributions#rpm-based-distributions)

If you need to manage multiple Node versions on one machine, [nvm](https://github.com/nvm-sh/nvm) (macOS/Linux) and [nvm-windows](https://github.com/coreybutler/nvm-windows) are the standard tools for that.

---

## 2. Install pnpm

This project uses [pnpm](https://pnpm.io) as the package manager (it's faster than npm and shares packages across projects). Install it via npm — it's a one-liner:

```bash
npm install -g pnpm
```

Verify:

```bash
pnpm -v   # should print 9.x or newer
```

> **Tip:** if you'd rather not use pnpm, you can swap every `pnpm` command below for `npm` and it'll still work — pnpm is just faster. The `pnpm-lock.yaml` is the source of truth for exact versions, though.

---

## 3. Get the project

```bash
git clone <this-repo-url> luonto
cd luonto
```

Or if you already have it locally, just:

```bash
cd path/to/luonto
```

---

## 4. Install dependencies

From inside the project folder:

```bash
pnpm install
```

This downloads everything listed in `package.json` into `node_modules/`. First run takes ~30 seconds.

---

## 5. Get a fal.ai API key

1. Go to <https://fal.ai/dashboard/keys>
2. Sign in (or create an account)
3. Click **Create new key**, copy the key (starts with something like `key_...`)

You'll paste this into the app on first launch — it's stored only in your browser, never on disk or in the code.

---

## 6. Run it

```bash
pnpm dev
```

You should see something like:

```
VITE v7.x  ready in 432 ms
➜  Local:   http://localhost:3000/
```

Open <http://localhost:3000> in your browser. Paste your fal.ai API key into the gate, hit **Save and continue**, and you're in.

---

## How to use the app

1. **Upload** a furniture photo (PNG / JPG / WebP). The app will run it through `fal-ai/birefnet/v2` (the "General Use Heavy" variant — best for objects like furniture) and show you the cutout on a checkered background.
2. **Pick an aspect ratio** for the output: square, portrait 4:3, landscape 16:9, or landscape 3:2.
3. **Drag and resize** the cutout inside the aspect-ratio frame to wherever you want it in the final composition.
4. **Choose a model:**
   - **GPT Image 2** — the app sends a black-and-white mask along with the composite. The product silhouette stays pixel-exact; only the area around it is regenerated. Slower but most precise.
   - **Nano Banana 2** — no mask. The model is told via prompt to keep the product as-is. Faster and often higher quality, but may slightly alter the product.
5. **Write a scene prompt** (e.g. "a sunlit Scandinavian living room, hardwood floor, large window with sheer curtains, photorealistic").
6. **Pick quality** (low / medium / high) and **how many variants** you want (1–4).
7. **Generate**. Hover any result to download it.

You can hit **Tweak position** to go back and reshuffle without paying for another background removal — the cutout is cached.

---

## Other commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run the app locally with hot reload (default). |
| `pnpm build` | Build a production bundle into `.output/`. |
| `pnpm preview` | Preview the production bundle locally. |
| `pnpm typecheck` | Run TypeScript without emitting files — useful before committing. |
| `pnpm lint` | Run ESLint. |
| `pnpm format` | Run Prettier across the codebase. |

---

## How it works (brief)

- **Frontend**: [TanStack Start](https://tanstack.com/start) (React 19 + Vite + file-based routing), [Tailwind v4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) base-nova components, [react-rnd](https://github.com/bokuweb/react-rnd) for the drag/resize cutout.
- **Backend**: a single Nitro API route at `/api/fal/proxy` (`src/routes/api/fal/proxy.ts`) that:
  1. reads your key from the `x-fal-key` header (set by the fal client middleware on every outgoing request),
  2. validates the target URL is on a fal-owned host,
  3. forwards the request to fal.ai with `Authorization: Key <yourkey>`,
  4. streams the response back.

  Your key never ends up in the page source — it sits in `localStorage` and is attached per request by `@fal-ai/client`.

- **Mask construction** (gpt-image-2 path only): `src/lib/mask.ts` renders two PNGs at the chosen output size — a **composite** (white canvas + cutout drawn at the user's position/scale) and a **mask** (black under the cutout silhouette dilated by 4 px so the model has a small blend ring; white everywhere else). White means "edit this area", black means "preserve exactly" — that's fal's documented convention for `mask_url`.

---

## Privacy & cost notes

- Your fal.ai key is stored in your browser's `localStorage` only. Click the key icon in the top-right to replace or sign out (clears it from localStorage).
- Each generation costs whatever fal.ai charges for those models — check pricing at <https://fal.ai/pricing>.
- Background removal is cached in memory while the page is open; tweaking position or prompt does not re-pay for `birefnet/v2`.

---

## Troubleshooting

- **"Missing fal API key"** when generating → your key wasn't saved. Click the key icon in the header and paste it again.
- **CORS / network errors** → make sure `pnpm dev` is still running and you're on `http://localhost:3000` (the proxy lives there). Don't open `index.html` directly.
- **Background removal failed** → the source image may be too large. Try resizing it under ~10 MB and re-uploading.
- **The product looks slightly different in the result** → switch the model dropdown to **GPT Image 2** for pixel-exact preservation via the mask.
- **`pnpm: command not found`** → run `npm install -g pnpm` again, or just substitute `npm` for `pnpm` in every command above.
- **`node: command not found`** → close and reopen your terminal so it picks up the updated `PATH` from the Node.js installer.
