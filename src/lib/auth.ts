import { cookies } from "next/headers";
import { dbGet, dbRun } from "./db";
import { signSessionToken, verifySessionToken } from "./crypto";
import { AccessState, PublicSettings, UserPublic } from "@/types/honyme";

export const SESSION_COOKIE = "honyme_session";

export interface DbUserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: "user" | "admin";
  plan: "free" | "pro";
  videos_today: number;
  videos_today_date: string;
  total_videos: number;
  created_at: string;
}

export function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function toUserPublic(row: DbUserRow): UserPublic {
  const today = todayDateStr();
  const videosToday = row.videos_today_date === today ? Number(row.videos_today || 0) : 0;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    plan: row.plan,
    videosToday,
    totalVideos: Number(row.total_videos || 0),
    createdAt: row.created_at,
  };
}

export async function setSessionCookie(userId: string, role: "user" | "admin"): Promise<void> {
  const token = signSessionToken({
    uid: userId,
    role,
    exp: Date.now() + 14 * 86400 * 1000,
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 14 * 86400,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<UserPublic | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const payload = verifySessionToken(raw);
  if (!payload) return null;
  const row = await dbGet<DbUserRow>("SELECT * FROM honyme_users WHERE id = ?", payload.uid);
  if (!row) return null;
  return toUserPublic(row);
}

export function computeAccessState(
  user: UserPublic | null,
  pub: PublicSettings
): AccessState {
  if (!user) {
    return {
      canExport: true, // Guest preview allowed, login required to save/export beyond guest
      dailyUsed: 0,
      dailyLimit: pub.dailyFreeLimit,
      remainingToday: pub.dailyFreeLimit,
      isPro: false,
      watermark: true,
      maxQuality: "720p",
    };
  }

  if (user.role === "admin" || user.plan === "pro") {
    return {
      canExport: true,
      dailyUsed: user.videosToday,
      dailyLimit: 9999,
      remainingToday: 9999,
      isPro: true,
      watermark: false,
      maxQuality: "1080p",
    };
  }

  const remaining = Math.max(0, pub.dailyFreeLimit - user.videosToday);
  return {
    canExport: remaining > 0,
    dailyUsed: user.videosToday,
    dailyLimit: pub.dailyFreeLimit,
    remainingToday: remaining,
    isPro: false,
    watermark: true,
    maxQuality: "720p",
    reason:
      remaining === 0
        ? `Aaj ki ${pub.dailyFreeLimit} free videos ki limit poori ho gayi. Unlimited 1080p exports ke liye Pro (₹${pub.proPriceInr}/mo) upgrade karein.`
        : undefined,
  };
}

export async function incrementUserVideoCount(userId: string): Promise<void> {
  const today = todayDateStr();
  const row = await dbGet<DbUserRow>("SELECT * FROM honyme_users WHERE id = ?", userId);
  if (!row) return;
  const nextToday = row.videos_today_date === today ? Number(row.videos_today || 0) + 1 : 1;
  await dbRun(
    `UPDATE honyme_users SET videos_today = ?, videos_today_date = ?, total_videos = total_videos + 1 WHERE id = ?`,
    nextToday,
    today,
    userId
  );
}
