# DOCX Fill Workspace

## Apps

- `server`: Node + Express + LangChain + Tongyi backend
- `web`: Vue 3 frontend with in-browser DOCX generation

## Run

1. Install dependencies: `pnpm install`
2. Configure backend env in `server/.env`
3. Start both apps: `pnpm dev`

## Backend env

Create `server/.env`:

```bash
PORT=3000
DASHSCOPE_API_KEY=your_key
TONGYI_MODEL=qwen-plus
```

