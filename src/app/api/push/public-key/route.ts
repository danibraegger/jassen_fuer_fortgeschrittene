import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getVapidPublicKey } from "@/lib/push";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const publicKey = getVapidPublicKey();
  if (!publicKey) {
    return NextResponse.json(
      {
        configured: false,
        error: "VAPID_PUBLIC_KEY ist noch nicht konfiguriert.",
      },
      { status: 200 }
    );
  }

  return NextResponse.json({ configured: true, publicKey }, { status: 200 });
}
