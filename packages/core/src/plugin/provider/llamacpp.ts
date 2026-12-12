import { Effect, Schema } from "effect"
import { createLocalProviderPlugin } from "./local.js"

const providerID = "llamacpp"

const Meta = Schema.Struct({
  n_ctx: Schema.NullOr(Schema.Int).pipe(Schema.optional),
}).pipe(Schema.optional)

const RemoteModel = Schema.Struct({
  id: Schema.String,
  owned_by: Schema.String.pipe(Schema.optional),
  meta: Meta,
})

const Response = Schema.Struct({ data: Schema.Array(RemoteModel) })

export const make = createLocalProviderPlugin({
  id: "opencode.provider.llamacpp",
  providerID,
  name: "llama.cpp",
  origin: "http://127.0.0.1:8080",
  discover: (client) =>
    Effect.gen(function* () {
      yield* client.get("/health")
      const response = yield* client.getJson("/v1/models", Response)
      return response.data
        .filter((model) => model.id.length > 0 && (model.owned_by === undefined || model.owned_by === providerID))
        .toSorted((a, b) => a.id.localeCompare(b.id))
    }),
  model: (item) => ({
    id: item.id,
    context: item.meta?.n_ctx ?? undefined,
  }),
})

export const LlamaCppPlugin = make()
