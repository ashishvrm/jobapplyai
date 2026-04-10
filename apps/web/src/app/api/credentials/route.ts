import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/credentials
 * Returns list of credentials (domain + username only — no password_enc for security).
 */
export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: credentials, error } = await supabase
      .from("credentials_vault")
      .select("id, site_domain, username, created_at")
      .eq("user_id", user.id)
      .order("site_domain", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "Failed to fetch credentials" },
        { status: 500 }
      );
    }

    return NextResponse.json({ credentials: credentials ?? [] });
  } catch (err) {
    console.error("[api/credentials] GET error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/credentials
 * Store a new encrypted credential.
 * Body: { site_domain, username, password_enc, iv, salt }
 * password_enc is already encrypted client-side via AES-256-GCM.
 */
export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { site_domain, username, password_enc, iv, salt } =
      await request.json();

    if (!site_domain || !username || !password_enc || !iv || !salt) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("credentials_vault")
      .insert({
        user_id: user.id,
        site_domain: site_domain.trim(),
        username: username.trim(),
        password_enc,
        iv,
        salt,
      })
      .select("id, site_domain, username, created_at")
      .single();

    if (error) {
      console.error("[api/credentials] POST error:", error);
      return NextResponse.json(
        { error: "Failed to store credential" },
        { status: 500 }
      );
    }

    return NextResponse.json({ credential: data });
  } catch (err) {
    console.error("[api/credentials] POST error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
