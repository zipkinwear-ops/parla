import { I18nProvider } from "@/i18n/client";
import { getI18n } from "@/i18n/server";
import { getCurrentUser } from "@/server/current-user";
import { premiumVoiceAvailable } from "@/server/services/tts";
import { SpeechConfigProvider } from "@/components/lesson/speech-config";

/** Resolves the UI locale (request-time) and exposes the dictionary and speech capabilities to client components. */
export async function Providers({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getI18n();
  const user = await getCurrentUser();
  return (
    <I18nProvider locale={locale} dict={t}>
      <SpeechConfigProvider value={{ premiumVoice: !!user && premiumVoiceAvailable(user.plan) }}>{children}</SpeechConfigProvider>
    </I18nProvider>
  );
}
