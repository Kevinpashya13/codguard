import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE = "codguard_demo_session";

export async function GET(request: NextRequest) {
  const raw = request.cookies.get(SESSION_COOKIE)?.value;
  if (!raw) {
    return NextResponse.json({
      ok: true,
      data: {
        authenticated: false,
        user: null,
      },
    });
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(raw));
    return NextResponse.json({
      ok: true,
      data: { authenticated: true, user: parsed },
    });
  } catch {
    return NextResponse.json({
      ok: true,
      data: { authenticated: false, user: null },
    });
  }
}

export async function POST(request: NextRequest) {
  let email = "demo@nusantarastreetwear.id";
  let storeName = "Nusantara Streetwear";

  try {
    const body = await request.json();
    if (typeof body?.email === "string" && body.email.trim().includes("@")) {
      email = body.email.trim();
    }
    if (typeof body?.store_name === "string" && body.store_name.trim().length > 1) {
      storeName = body.store_name.trim();
    }
  } catch {
    // Default 1-click demo session without body
  }

  const user = {
    name: email === "demo@nusantarastreetwear.id" ? "Admin Demo Seller" : email.split("@")[0],
    email,
    store_name: storeName,
    role: "OWNER_DEMO",
    signed_in_at: new Date().toISOString(),
  };

  const response = NextResponse.json({
    ok: true,
    data: {
      authenticated: true,
      user,
      redirect_url: "/dashboard",
    },
  });

  response.cookies.set(SESSION_COOKIE, encodeURIComponent(JSON.stringify(user)), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true, data: { authenticated: false } });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
