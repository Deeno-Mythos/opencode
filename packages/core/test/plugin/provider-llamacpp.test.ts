import { Config } from "@opencode/core/config"
import { Model } from "@opencode/core/model"
import { Plugin } from "@opencode/core/plugin"
import { PluginHost } from "@opencode/core/plugin/host"
import { ProviderPlugins } from "@opencode/core/plugin/provider"
import { make, LlamaCppPlugin } from "@opencode/core/plugin/provider/llamacpp"
import { Provider } from "@opencode/core/provider"
import { describe, expect } from "bun:test"
import { Effect, Layer } from "effect"
import { eventually } from "../lib/eventually"
import { testEffect } from "../lib/effect"
import { PluginTestLayer } from "./fixture"

const it = testEffect(Layer.merge(PluginTestLayer, Config.testLayer()))

const addPlugin = Effect.fn(function* (origin: string, interval: Parameters<typeof make>[1] = "1 hour") {
  const plugin = yield* Plugin.Service
  const host = yield* PluginHost.make(plugin, "test")
  yield* make(origin, interval).effect(host)
})

const remoteModel = (id: string, n_ctx?: number, owned_by?: string) => ({
  id,
  object: "model",
  created: 1,
  ...(owned_by === undefined ? {} : { owned_by }),
  ...(n_ctx === undefined ? {} : { meta: { n_ctx } }),
})

describe("LlamaCppPlugin", () => {
  it.live("waits for readiness and discovers llama.cpp model metadata", () =>
    Effect.acquireUseRelease(
      Effect.sync(() => {
        const state = { healthy: false, models: 0 }
        return {
          state,
          server: Bun.serve({
            port: 0,
            fetch: (request) => {
              const path = new URL(request.url).pathname
              if (path === "/health") return new Response(null, { status: state.healthy ? 200 : 503 })
              state.models++
              return Response.json({
                object: "list",
                data: [
                  remoteModel("minicpm2b", 8192, "llamacpp"),
                  remoteModel("no-owned-by"),
                  remoteModel("foreign-model", 4096, "other"),
                ],
              })
            },
          }),
        }
      }),
      ({ state, server }) =>
        Effect.gen(function* () {
          const providers = yield* Provider.Service
          const modelState = yield* Model.Service
          const providerID = Provider.ID.make("llamacpp")
          expect(LlamaCppPlugin.id).toBe("opencode.provider.llamacpp")
          expect(ProviderPlugins.map((item) => item.id)).toContain("opencode.provider.llamacpp")
          yield* addPlugin(server.url.origin, "5 millis")
          yield* Effect.promise(() => Bun.sleep(20))
          expect(yield* providers.get(providerID)).toBeUndefined()
          expect(state.models).toBe(0)

          state.healthy = true
          const model = yield* eventually(
            modelState.get(providerID, Model.ID.make("minicpm2b")),
            (item) => item !== undefined,
          )
          expect(yield* providers.get(providerID)).toEqual({
            id: providerID,
            name: "llama.cpp",
            package: "@opencode/ai/providers/openai-compatible",
            settings: { baseURL: `${server.url.origin}/v1`, provider: "llamacpp", apiKey: "" },
            activation: "enabled",
          })
          expect(model).toMatchObject({
            modelID: "minicpm2b",
            name: "minicpm2b",
            capabilities: { tools: false, input: ["text"], output: ["text"] },
            limit: { context: 8192 },
          })
          expect(yield* modelState.get(providerID, Model.ID.make("no-owned-by"))).toMatchObject({
            limit: { context: 200_000 },
          })
          expect(yield* modelState.get(providerID, Model.ID.make("foreign-model"))).toBeUndefined()
        }),
      ({ server }) => Effect.promise(() => server.stop(true)),
    ),
  )
})
