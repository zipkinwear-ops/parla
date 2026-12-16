/**
 * Community against a real embedded PostgreSQL: membership and email gates,
 * content rules, blocking both ways, one report per person, auto-hide,
 * moderator decisions and reply notifications.
 */
import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { createAccount, exportUserData } from "@/server/services/accounts";
import {
  AUTO_HIDE_REPORTS,
  blockUser,
  contentProblem,
  createComment,
  createPost,
  deleteItem,
  feed,
  moderate,
  moderationQueue,
  postThread,
  reportItem,
  setCommunityOptIn,
  unblockUser,
  type Actor,
} from "@/server/services/community";
import { listNotifications } from "@/server/services/notifications";

let n = 0;
async function member(name: string, role = "learner"): Promise<Actor> {
  const r = await createAccount({ email: `c${++n}-${name.toLowerCase()}@example.com`, password: "correct horse battery staple", displayName: name, locale: "en" });
  if (!r.ok) throw new Error(r.error);
  const db = await getDb();
  await setCommunityOptIn(db, r.userId, true);
  if (role !== "learner") await db.update(s.users).set({ role }).where(eq(s.users.id, r.userId));
  return { userId: r.userId, role, optedIn: true, mustVerifyEmail: false };
}

describe("content rules", () => {
  it("rejects empty, overlong, links and private contact details", () => {
    expect(contentProblem("  ", 10)).toBe("empty");
    expect(contentProblem("x".repeat(11), 10)).toBe("too_long");
    expect(contentProblem("see https://spam.example", 100)).toBe("links");
    expect(contentProblem("visit www.spam.example", 100)).toBe("links");
    expect(contentProblem("go to cheap-pills.com now", 100)).toBe("links");
    expect(contentProblem("mail me: ada@example.org", 100)).toBe("contact");
    expect(contentProblem("call +90 532 123 45 67", 100)).toBe("contact");
    expect(contentProblem("I have 3 cats and 2 dogs. Is it 'fewer' or 'less'?", 100)).toBeNull();
    expect(contentProblem("Mr. Smith arrived at 5 p.m. yesterday.", 100)).toBeNull();
  });
});

describe("community", () => {
  it("requires membership and, when email works, a verified address", async () => {
    const db = await getDb();
    const a = await member("Ada");
    await expect(createPost(db, { ...a, optedIn: false }, { language: "en", kind: "post", body: "Hello" })).rejects.toMatchObject({ code: "not_opted_in" });
    await expect(createPost(db, { ...a, mustVerifyEmail: true }, { language: "en", kind: "post", body: "Hello" })).rejects.toMatchObject({ code: "unverified" });
    await expect(createPost(db, a, { language: "xx", kind: "post", body: "Hello" })).rejects.toMatchObject({ code: "invalid" });
    await expect(createPost(db, a, { language: "en", kind: "ad", body: "Hello" })).rejects.toMatchObject({ code: "invalid" });
    await expect(createPost(db, a, { language: "en", kind: "post", body: "buy at https://x.example" })).rejects.toMatchObject({ code: "links" });
    const id = await createPost(db, a, { language: "en", kind: "question", body: "  Is it 'in' or 'on' the bus?  " });
    const [row] = await db.select().from(s.communityPosts).where(eq(s.communityPosts.id, id));
    expect(row.body).toBe("Is it 'in' or 'on' the bus?");

    const events = await db.select().from(s.consentEvents).where(and(eq(s.consentEvents.userId, a.userId), eq(s.consentEvents.kind, "community")));
    expect(events.map((e) => e.granted)).toEqual([true]);
  });

  it("keeps languages apart and notifies the author of replies", async () => {
    const db = await getDb();
    const author = await member("Bora");
    const helper = await member("Cem");
    const postId = await createPost(db, author, { language: "de", kind: "correction", body: "Ich habe gestern nach Berlin gefahren." });
    expect((await feed(db, helper, "de")).map((p) => p.id)).toContain(postId);
    expect((await feed(db, helper, "fr")).map((p) => p.id)).not.toContain(postId);

    await createComment(db, helper, { postId, body: "Almost! With movement verbs use 'sein'.", correction: "Ich bin gestern nach Berlin gefahren." });
    await createComment(db, author, { postId, body: "Danke!" }); // own reply: no self-notification
    const thread = await postThread(db, author, postId);
    expect(thread?.comments.map((c) => c.correction)).toEqual(["Ich bin gestern nach Berlin gefahren.", null]);
    expect(thread?.post.comments).toBe(2);

    const notes = await listNotifications(db, author.userId, "en");
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ kind: "community_reply", title: "New reply to your post", href: `/community/${postId}` });
    expect(notes[0].body).toContain("Cem: Almost!");
  });

  it("blocking hides people from each other in both directions", async () => {
    const db = await getDb();
    const a = await member("Deniz");
    const b = await member("Ece");
    const pa = await createPost(db, a, { language: "es", kind: "post", body: "Hola a todos" });
    const pb = await createPost(db, b, { language: "es", kind: "post", body: "Buenos días" });
    await expect(blockUser(db, a, a.userId)).rejects.toMatchObject({ code: "self" });
    await blockUser(db, a, b.userId);
    await blockUser(db, a, b.userId); // idempotent

    expect((await feed(db, a, "es")).map((p) => p.id)).not.toContain(pb);
    expect((await feed(db, b, "es")).map((p) => p.id)).not.toContain(pa);
    expect(await postThread(db, b, pa)).toBeNull();
    await expect(createComment(db, b, { postId: pa, body: "hi" })).rejects.toMatchObject({ code: "blocked" });

    await unblockUser(db, a, b.userId);
    expect((await feed(db, b, "es")).map((p) => p.id)).toContain(pa);
  });

  it("counts one report per person and auto-hides after independent reports", async () => {
    const db = await getDb();
    const author = await member("Spammer");
    const postId = await createPost(db, author, { language: "fr", kind: "post", body: "Bonjour, tout le monde" });
    const reporters = await Promise.all(Array.from({ length: AUTO_HIDE_REPORTS }, (_, i) => member(`Reporter${i}`)));
    await expect(reportItem(db, author, { type: "post", id: postId, reason: "spam" })).rejects.toMatchObject({ code: "self" });
    await expect(reportItem(db, reporters[0], { type: "post", id: postId, reason: "nope" })).rejects.toMatchObject({ code: "invalid" });

    // The same person reporting repeatedly counts once.
    for (let i = 0; i < 5; i++) expect(await reportItem(db, reporters[0], { type: "post", id: postId, reason: "spam" })).toEqual({ hidden: false });
    expect(await reportItem(db, reporters[1], { type: "post", id: postId, reason: "harassment" })).toEqual({ hidden: false });
    expect(await reportItem(db, reporters[2], { type: "post", id: postId, reason: "spam" })).toEqual({ hidden: true });

    const viewer = await member("Viewer");
    expect((await feed(db, viewer, "fr")).map((p) => p.id)).not.toContain(postId);
    expect(await postThread(db, viewer, postId)).toBeNull();
    // The author still sees it, marked hidden, and was told why.
    const own = (await feed(db, author, "fr")).find((p) => p.id === postId);
    expect(own?.hidden).toBe(true);
    expect((await listNotifications(db, author.userId, "en")).map((x) => x.kind)).toContain("community_hidden");
    await expect(createComment(db, viewer, { postId, body: "hello" })).rejects.toMatchObject({ code: "not_found" });

    // Moderator queue and decisions.
    const mod = await member("Mod", "moderator");
    await expect(moderationQueue(db, viewer)).rejects.toMatchObject({ code: "forbidden" });
    const queue = await moderationQueue(db, mod);
    const item = queue.find((q) => q.type === "post" && q.id === postId);
    expect(item).toMatchObject({ reports: 3, hidden: true, reasons: { spam: 2, harassment: 1 } });
    expect((await feed(db, mod, "fr")).map((p) => p.id)).toContain(postId);

    await expect(moderate(db, viewer, { type: "post", id: postId, decision: "restore" })).rejects.toMatchObject({ code: "forbidden" });
    await moderate(db, mod, { type: "post", id: postId, decision: "restore" });
    expect((await feed(db, viewer, "fr")).map((p) => p.id)).toContain(postId);
    expect((await moderationQueue(db, mod)).find((q) => q.id === postId && q.type === "post")).toBeUndefined();
    const resolved = await db.select().from(s.reports).where(and(eq(s.reports.targetType, "post"), eq(s.reports.targetId, String(postId))));
    expect(resolved.every((r) => r.resolution === "restored" && r.resolvedAt)).toBe(true);
  });

  it("lets moderators remove reported replies and authors delete only their own items", async () => {
    const db = await getDb();
    const a = await member("Gül");
    const b = await member("Hakan");
    const mod = await member("Ilke", "moderator");
    const postId = await createPost(db, a, { language: "ru", kind: "post", body: "Привет!" });
    const commentId = await createComment(db, b, { postId, body: "You are bad at this" });
    await expect(deleteItem(db, a, "comment", commentId)).rejects.toMatchObject({ code: "forbidden" });
    await reportItem(db, a, { type: "comment", id: commentId, reason: "harassment" });
    expect((await moderationQueue(db, mod)).find((q) => q.type === "comment" && q.id === commentId)).toMatchObject({ postId, reports: 1, hidden: false });
    await moderate(db, mod, { type: "comment", id: commentId, decision: "remove" });
    expect((await postThread(db, a, postId))?.comments).toEqual([]);

    await deleteItem(db, a, "post", postId);
    expect(await postThread(db, a, postId)).toBeNull();
  });

  it("includes community data in the export", async () => {
    const db = await getDb();
    const a = await member("Jale");
    const b = await member("Kaan");
    await createPost(db, a, { language: "zh", kind: "post", body: "你好" });
    await blockUser(db, a, b.userId);
    const data = await exportUserData(a.userId);
    expect(data?.communityPosts).toHaveLength(1);
    expect(data?.blockedUsers).toHaveLength(1);
  });
});
