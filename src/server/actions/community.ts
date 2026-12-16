"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb, type DB } from "@/db";
import { accountLimit } from "@/lib/rate-limit";
import { errorInfo, logger } from "@/lib/logger";
import { communityActor, getCurrentUser, type CurrentUser } from "@/server/current-user";
import {
  blockUser,
  CommunityError,
  createComment,
  createPost,
  deleteItem,
  moderate,
  reportItem,
  setCommunityOptIn,
  unblockUser,
  type TargetType,
} from "@/server/services/community";

export type ComposeState = { error?: string; ok?: number };

async function signedIn(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Only community pages are valid return targets. */
function back(form: FormData, fallback = "/community") {
  const b = String(form.get("back") ?? "");
  return /^\/community(\/\d+|\/moderation)?$/.test(b) ? b : fallback;
}

const withParam = (path: string, param: string) => `${path}${path.includes("?") ? "&" : "?"}${param}`;
const typeOf = (v: FormDataEntryValue | null): TargetType | null => (v === "post" || v === "comment" ? v : null);
const idOf = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

async function run<T>(user: CurrentUser, event: string, fn: (db: DB) => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    return { ok: true, value: await fn(await getDb()) };
  } catch (err) {
    if (err instanceof CommunityError) return { ok: false, error: err.code };
    logger.error(event, { userId: user.id, ...errorInfo(err) });
    return { ok: false, error: "server" };
  }
}

export async function joinCommunityAction() {
  const user = await signedIn();
  await setCommunityOptIn(await getDb(), user.id, true);
  revalidatePath("/", "layout");
  redirect("/community");
}

export async function leaveCommunityAction() {
  const user = await signedIn();
  await setCommunityOptIn(await getDb(), user.id, false);
  revalidatePath("/", "layout");
  redirect("/community");
}

export async function createPostAction(_prev: ComposeState, form: FormData): Promise<ComposeState> {
  const user = await signedIn();
  if (!(await accountLimit(user, `community:post:${user.id}`, 5, 60 * 60_000)).ok) return { error: "rate" };
  const r = await run(user, "community.post_failed", (db) =>
    createPost(db, communityActor(user), {
      language: user.settings.activeLanguage ?? "",
      kind: String(form.get("kind") ?? "post"),
      body: String(form.get("body") ?? ""),
    }),
  );
  if (!r.ok) return { error: r.error };
  revalidatePath("/community");
  return { ok: r.value };
}

export async function createCommentAction(_prev: ComposeState, form: FormData): Promise<ComposeState> {
  const user = await signedIn();
  const postId = idOf(form.get("postId"));
  if (!postId) return { error: "invalid" };
  if (!(await accountLimit(user, `community:comment:${user.id}`, 20, 60 * 60_000)).ok) return { error: "rate" };
  const r = await run(user, "community.comment_failed", (db) =>
    createComment(db, communityActor(user), { postId, body: String(form.get("body") ?? ""), correction: String(form.get("correction") ?? "") }),
  );
  if (!r.ok) return { error: r.error };
  revalidatePath(`/community/${postId}`);
  return { ok: r.value };
}

export async function reportAction(form: FormData) {
  const user = await signedIn();
  const to = back(form);
  const type = typeOf(form.get("type"));
  const id = idOf(form.get("id"));
  if (!type || !id) redirect(withParam(to, "error=invalid"));
  if (!(await accountLimit(user, `community:report:${user.id}`, 20, 60 * 60_000)).ok) redirect(withParam(to, "error=rate"));
  const r = await run(user, "community.report_failed", (db) => reportItem(db, communityActor(user), { type, id, reason: String(form.get("reason") ?? "") }));
  redirect(withParam(to, r.ok ? "reported=1" : `error=${r.error}`));
}

export async function blockAction(form: FormData) {
  const user = await signedIn();
  const target = String(form.get("userId") ?? "");
  if (!(await accountLimit(user, `community:block:${user.id}`, 30, 60 * 60_000)).ok) redirect("/community?error=rate");
  const r = await run(user, "community.block_failed", (db) => blockUser(db, communityActor(user), target));
  revalidatePath("/community");
  redirect(r.ok ? "/community?blocked=1" : `/community?error=${r.error}`);
}

export async function unblockAction(form: FormData) {
  const user = await signedIn();
  await run(user, "community.unblock_failed", (db) => unblockUser(db, communityActor(user), String(form.get("userId") ?? "")));
  revalidatePath("/community");
  redirect("/community#blocked");
}

export async function deleteItemAction(form: FormData) {
  const user = await signedIn();
  const type = typeOf(form.get("type"));
  const id = idOf(form.get("id"));
  const to = back(form);
  if (!type || !id) redirect(withParam(to, "error=invalid"));
  const r = await run(user, "community.delete_failed", (db) => deleteItem(db, communityActor(user), type, id));
  // A deleted post has no page left to return to.
  redirect(r.ok ? (type === "post" ? "/community?deleted=1" : withParam(to, "deleted=1")) : withParam(to, `error=${r.error}`));
}

export async function moderateAction(form: FormData) {
  const user = await signedIn();
  const type = typeOf(form.get("type"));
  const id = idOf(form.get("id"));
  const decision = form.get("decision");
  if (!type || !id || (decision !== "restore" && decision !== "remove")) redirect("/community/moderation?error=invalid");
  const r = await run(user, "community.moderate_failed", (db) => moderate(db, communityActor(user), { type, id, decision }));
  if (r.ok) logger.info("community.moderated", { moderatorId: user.id, type, id, decision });
  redirect(r.ok ? "/community/moderation?done=1" : `/community/moderation?error=${r.error}`);
}
