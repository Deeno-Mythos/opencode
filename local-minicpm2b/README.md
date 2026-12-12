# MiniCPM-2B local model for this opencode fork

This fork adds a built-in `llamacpp` provider. It finds models from a local
llama.cpp server. The tested model is `MiniCPM5-2B.Q8_0.gguf` (2.5 GB class,
2.52B params reported by the server) served with alias `minicpm2b`.

Tool call means the model asks opencode to run a step, for example read a
file. A plain chat reply only proves chat works. Tool use must be tested
separately. On 2026-12-12 a direct llama.cpp request with one `get_weather`
tool returned a correct tool call for city `Manila`. That proves raw tool
format only. It does not prove full opencode tool loops.

Full opencode test on 2026-12-12 (fork CLI run, context 32768): the model
listed as `llamacpp/minicpm2b`, answered, and made tool calls, so the
provider path works. But task accuracy failed: asked to read `hello.txt`
(secret word `BLUEFALCON42`), it invented wrong Bun APIs, looped, and ended
with "The file is empty." That is false. Do not trust this 2B model for
file or code tasks without checking its work.

## Start the model server

Requirements: llama.cpp server (`llama-server`), for example from WinGet
package `ggml.llamacpp`, and the GGUF model file in the Hugging Face cache.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\local-minicpm2b\start-llama-minicpm2b.ps1
```

Defaults: port 8080, context 32768, alias `minicpm2b`. Press Ctrl+C to stop.
Context 8192 is too small for opencode: a test sent 16035 tokens and the
server rejected it. Use 16384 only for small tests. Use 32768 for opencode.

Useful options:

```powershell
.\local-minicpm2b\start-llama-minicpm2b.ps1 -Port 8080 -Context 8192
.\local-minicpm2b\start-llama-minicpm2b.ps1 -ModelPath "C:\path\to\model.gguf" -Alias minicpm2b
```

Check the server in a second window:

```powershell
curl.exe http://127.0.0.1:8080/health
curl.exe http://127.0.0.1:8080/v1/models
```

## Use it in opencode

Copy `opencode.example.json` settings into your project config
(`opencode.json` in the project root) or your global config
(`~/.config/opencode/opencode.json`). The key parts are:

```json
{
  "model": "llamacpp/minicpm2b",
  "providers": {
    "llamacpp": {
      "settings": { "baseURL": "http://127.0.0.1:8080/v1" }
    }
  }
}
```

For this repo, run the CLI from source after `bun install`:

```powershell
bun run --cwd packages/cli src/index.ts --model llamacpp/minicpm2b
```

A plugin is not needed. The `llamacpp` provider in
`packages/core/src/plugin/provider/llamacpp.ts` waits for `/health`, reads
`/v1/models`, and uses `meta.n_ctx` as the context limit when present.

## Stop and rollback

- Stop the model: Ctrl+C in the server window.
- Remove local changes: delete this `local-minicpm2b` folder and revert the
  two provider files (`llamacpp.ts` plugin, its registration, its test).
- Remove the fork: delete `Deeno-Mythos/opencode` on GitHub and delete this
  clone folder.
- Restore global config: copy back the backup file
  `opencode.json.bak-minicpm2b-20261212-194113` made before this work.

## Limits

- A 2B model is weak for long agent tasks. Expect wrong tool calls sometimes.
- Context 8192 is too small for opencode prompts (test: 16035 tokens sent,
  server limit 8192). Default is now 32768. Larger context uses more RAM.
- Speed on the test PC (i3-1215U, 16 GB RAM) was about 9.7 tokens per second
  for chat in a direct server test. Your speed can differ.
