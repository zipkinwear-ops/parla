"use client";

import { createContext, useContext } from "react";

/**
 * What the server says about speech for this user. Only booleans: provider
 * keys never reach the browser.
 */
export type SpeechConfig = { premiumVoice: boolean };

const Ctx = createContext<SpeechConfig>({ premiumVoice: false });

export function SpeechConfigProvider({ value, children }: { value: SpeechConfig; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSpeechConfig() {
  return useContext(Ctx);
}
