"use client";
import { useEffect, useMemo, useState } from "react";
import { useReadContract, useReadContracts } from "wagmi";
import { keepPreviousData } from "@tanstack/react-query";
import { formatEther } from "viem";
import { DEMO_IDEAS, demoById } from "@/lib/demoIdeas";
import { applyPublicMetadata, demoToListing, type Listing } from "@/lib/listing";
import { fetchPublicMetadata, parsePublicPointer, type PublicMetadata } from "@/lib/publicMetadata";
import { CONTRACTS_DEPLOYED, REGISTRY_ADDRESS, registryAbi } from "@/lib/contracts";
import { shortAddr } from "./ui";
import { scoreListing } from "@/lib/scoring";
import { useLang } from "@/lib/i18n";

export const trimNum = (v: string) =>
  v.includes(".") ? v.replace(/0+$/, "").replace(/\.$/, "") : v;

const ZERO = "0x0000000000000000000000000000000000000000";

/**
 * Shared listing loader: on-chain ideas from IdeaRegistry (prices, status,
 * seller, createdAt are real) merged with labelled DEMO metadata for the
 * seed ids that have public demo content. Plain on-chain listings keep only
 * what the chain exposes — optional fields stay absent, never invented.
 * When contracts are not configured, falls back to the DEMO seed listings.
 */
export function useListings(limit = 50) {
  const { lang, t } = useLang();
  const {
    data: nextId,
    isLoading: loadingCount,
    isError: countError,
    refetch: refetchCount,
  } = useReadContract({
    address: REGISTRY_ADDRESS,
    abi: registryAbi,
    functionName: "nextIdeaId",
    query: { enabled: CONTRACTS_DEPLOYED, retry: 3, retryDelay: 1500, staleTime: 15_000 },
  });
  const count = nextId ? Number(nextId) - 1 : 0;
  const {
    data: ideas,
    isLoading: loadingIdeas,
    isError: ideasError,
  } = useReadContracts({
    contracts: Array.from({ length: Math.min(count, limit) }, (_, i) => ({
      address: REGISTRY_ADDRESS!,
      abi: registryAbi,
      functionName: "getIdea" as const,
      args: [BigInt(i + 1)] as const,
    })),
    query: { enabled: CONTRACTS_DEPLOYED && count > 0, retry: 3, retryDelay: 1500, placeholderData: keepPreviousData },
  });

  // Opt-in public Level-1 metadata for real listings, discovered from the
  // on-chain URI fragment and hash-verified before display/scoring.
  const [publicMeta, setPublicMeta] = useState<Record<number, PublicMetadata>>({});
  useEffect(() => {
    if (!ideas) return;
    let cancelled = false;
    const jobs: Promise<void>[] = [];
    ideas.forEach((r, i) => {
      const idea = r.result as unknown as { contentHash?: string; ciphertextURI?: string } | undefined;
      if (!idea || demoById(i + 1)) return;
      const pointer = parsePublicPointer(idea.ciphertextURI);
      if (!pointer) return;
      jobs.push(fetchPublicMetadata(pointer, idea.contentHash).then((meta) => {
        if (!cancelled && meta) setPublicMeta((prev) => (prev[i + 1] ? prev : { ...prev, [i + 1]: meta }));
      }));
    });
    void Promise.allSettled(jobs);
    return () => { cancelled = true; };
  }, [ideas]);

  const listings: Listing[] = useMemo(() => {
    if (!CONTRACTS_DEPLOYED) return DEMO_IDEAS.map(demoToListing);
    if (!ideas) return [];
    const out: Listing[] = [];
    ideas.forEach((r, i) => {
      const idea = r.result as unknown as
        | {
            creator: string;
            contentHash: string;
            ciphertextURI: string;
            category: number;
            level1Price: bigint;
            level2Price: bigint;
            fullPrice: bigint;
            createdAt: bigint;
            active: boolean;
            soldExclusive: boolean;
          }
        | undefined;
      if (!idea || idea.creator === ZERO) return;
      const demo = demoById(i + 1);
      const l1 = formatEther(idea.level1Price);
      const l2 = formatEther(idea.level2Price);
      const full = formatEther(idea.fullPrice);
      const base: Listing = {
        id: i + 1,
        categoryIndex: idea.category,
        hook: demo ? demo.hook : t("explore.sealedHook", { id: i + 1 }),
        isDemo: Boolean(demo),
        publicScore: null,
        sellerLabel: demo ? demo.seller : shortAddr(idea.creator),
        sellerAddress: idea.creator,
        deals: demo ? demo.deals : null,
        status: idea.soldExclusive ? "sold" : idea.active ? "active" : "inactive",
        createdAt: Number(idea.createdAt),
        // Public demo metadata only for labelled seed listings.
        problem: demo?.problem,
        targetMarket: demo?.targetMarket,
        businessModel: demo?.businessModel,
        keywords: demo?.keywords,
        dealType: demo?.dealType,
        readiness: demo?.readiness,
        complexity: demo?.feasibility.complexity,
        mvpTime: demo?.feasibility.mvpTime,
        price: { l1: Number(l1), l2: Number(l2), full: Number(full) },
        priceLabel: {
          l1: `${trimNum(l1)} tBNB`,
          l2: `${trimNum(l2)} tBNB`,
          full: `${trimNum(full)} tBNB`,
        },
      };
      const scored = { ...base, publicScore: scoreListing(base).overall };
      const meta = publicMeta[i + 1];
      out.push(meta ? applyPublicMetadata(scored, meta) : scored);
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ideas, lang, publicMeta]);

  return {
    listings,
    count,
    loading: CONTRACTS_DEPLOYED && (loadingCount || (count > 0 && loadingIdeas)),
    rpcError: CONTRACTS_DEPLOYED && (countError || ideasError),
    refetch: refetchCount,
  };
}
