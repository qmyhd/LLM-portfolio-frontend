/**
 * Dev-only fixture switch for the trade-story BFF route.
 *
 * The live tables stay empty until Rollout, so the story view is built and
 * checked against a fixture: the backend's own `build_story` run in-process
 * on the RKLB bars and the approved mockup's notes and trades. Prices, bars,
 * dates, notes and claims are as built; every size (usd, quantity, lot
 * quantity, minUsd) is a synthetic placeholder (quantity 1, usd = price).
 *
 * Never served in production: the JSON is loaded with a dynamic import inside
 * the non-production branch only. For anyone but the owner the dollar fields
 * are nulled first, as the backend's `redact` does.
 */

import type { TradeStory } from "@/types/api";

function redacted(story: TradeStory): TradeStory {
  return {
    ...story,
    minUsd: null,
    trades: story.trades.map((t) => ({
      ...t,
      usd: null,
      quantity: null,
      lots: t.lots.map((lot) => ({ ...lot, quantity: null })),
    })),
  };
}

export async function fixtureFor(
  env: string,
  query: URLSearchParams,
  isOwner: boolean,
): Promise<TradeStory | null> {
  if (env === "production") return null;
  if (query.get("fixture") !== "rklb") return null;
  const mod = await import("@/app/api/stocks/[ticker]/story/fixture-rklb.json");
  const story = structuredClone((mod.default ?? mod) as unknown as TradeStory);
  return isOwner ? story : redacted(story);
}
