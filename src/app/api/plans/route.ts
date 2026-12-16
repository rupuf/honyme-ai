import { NextResponse } from "next/server";
import { dbAll } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const plans = await dbAll<{
    plan_id: string;
    name: string;
    price: number;
    videos_per_day: number;
    max_seconds: number;
  }>("SELECT * FROM honyme_plans WHERE price > 0 ORDER BY price ASC");
  return NextResponse.json({ plans });
}
