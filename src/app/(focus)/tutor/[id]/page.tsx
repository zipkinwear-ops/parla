import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { isLang } from "@/content/types";
import { tagLabel } from "@/content/error-tags";
import { scenarioById } from "@/content/scenarios";
import { features, show } from "@/lib/env";
import { personaById } from "@/lib/ai/personas";
import { tagsFor } from "@/lib/ai/prompts";
import { requireLearner, learnerCtx } from "@/server/current-user";
import { getEnrollment } from "@/server/services/learning";
import { loadConversation, MAX_MESSAGE_CHARS, MIN_TURNS_FOR_EVALUATION, tutorQuota } from "@/server/services/tutor";
import { langInfo } from "@/server/lang-info";
import { TutorChat } from "@/components/tutor/chat";

export const metadata: Metadata = { title: "Sohbet · Conversation" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireLearner();
  // A personal installation hides paid services that are not configured.
  if (!show.ai()) redirect("/home");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await getDb();
  const data = await loadConversation(db, user.id, id);
  if (!data) notFound();
  const { conv, messages, objectivesMet } = data;
  const lang = isLang(conv.language) ? conv.language : "en";
  const locale = user.settings.uiLocale === "en" ? "en" : "tr";
  const enr = await getEnrollment(db, user.id, lang);
  const scenario = conv.scenarioId ? scenarioById(conv.scenarioId) : undefined;
  const quota = await tutorQuota(db, learnerCtx(user));
  // Labels for every tag the tutor may use in this language, resolved on the server.
  const tagLabels = Object.fromEntries(tagsFor(lang).map((tag) => [tag, tagLabel(tag, locale)]));

  return (
    <TutorChat
      conversationId={conv.id}
      initialMessages={messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }))}
      initialObjectivesMet={objectivesMet}
      initialEvaluation={conv.endedAt ? ((conv.evaluation as never) ?? null) : null}
      ended={!!conv.endedAt}
      scenario={scenario ? { icon: scenario.icon, title: scenario.title[locale], brief: scenario.brief[locale], objectives: scenario.objectives.map((o) => o[locale]) } : null}
      twinName={user.settings.twinName || "Pip"}
      personaEmoji={personaById(conv.persona).emoji}
      lang={langInfo(lang, enr?.variant, locale)}
      tagLabels={tagLabels}
      voiceConsent={user.settings.voiceConsent}
      speechRate={user.settings.speechRate}
      canSend={features.ai() && user.settings.aiConsent}
      messagesLeft={quota.messagesLeft}
      maxChars={MAX_MESSAGE_CHARS}
      minTurns={MIN_TURNS_FOR_EVALUATION}
    />
  );
}
