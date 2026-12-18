"use client";
import { WagmiProvider as PlainWagmiProvider } from "wagmi";
import { WagmiProvider as PrivyWagmiProvider } from "@privy-io/wagmi";
import { PrivyProvider } from "@privy-io/react-auth";
import { bscTestnet } from "wagmi/chains";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { wagmiConfig, PRIVY_APP_ID } from "@/lib/wagmi";
import { LanguageProvider } from "@/lib/i18n";
import { CurrencyProvider } from "@/lib/currency";

export default function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const inner = PRIVY_APP_ID ? (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        loginMethods: ["google", "email", "twitter", "wallet"],
        appearance: { theme: "dark", accentColor: "#6d7cff", showWalletLoginFirst: false },
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
        defaultChain: bscTestnet,
        supportedChains: [bscTestnet],
      }}
    >
      <QueryClientProvider client={queryClient}>
        <PrivyWagmiProvider config={wagmiConfig as never}>{children}</PrivyWagmiProvider>
      </QueryClientProvider>
    </PrivyProvider>
  ) : (
    <PlainWagmiProvider config={wagmiConfig as never}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </PlainWagmiProvider>
  );
  return <LanguageProvider><CurrencyProvider>{inner}</CurrencyProvider></LanguageProvider>;
}
