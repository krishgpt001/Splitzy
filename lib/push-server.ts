import webpush from "web-push";
import { prisma } from "@/lib/prisma";

let configured = false;

function ensureConfigured() {
  if (configured) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@example.com";

  if (!publicKey || !privateKey) {
    // Notifications are an optional feature — if keys aren't set, we just skip
    // sending pushes instead of crashing the whole request.
    return;
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

/**
 * Sends a push notification to every subscribed member of a group,
 * except the member who triggered the action (excludeMemberId).
 */
export async function notifyGroup({
  groupId,
  excludeMemberId,
  title,
  body,
  url,
}: {
  groupId: string;
  excludeMemberId?: string;
  title: string;
  body: string;
  url: string;
}) {
  ensureConfigured();
  if (!configured) return;

  const subscriptions = await prisma.pushSubscription.findMany({
    where: {
      member: { groupId },
      ...(excludeMemberId ? { memberId: { not: excludeMemberId } } : {}),
    },
  });

  const payload = JSON.stringify({ title, body, url });

  await Promise.all(
    subscriptions.map(async (sub: { id: string; endpoint: string; p256dh: string; auth: string }) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        );
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        // 404/410 = the browser subscription is no longer valid — clean it up.
        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
        }
      }
    })
  );
}
