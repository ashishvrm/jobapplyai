import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

    const { data: skills, error } = await supabase
      .from("user_skills")
      .select("*")
      .eq("user_id", user.id)
      .order("skill_name", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "Failed to fetch skills" },
        { status: 500 }
      );
    }

    return NextResponse.json({ skills: skills ?? [] });
  } catch (err) {
    console.error("[api/skills] GET error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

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

    const { skill_name, proficiency, years_used } = await request.json();

    if (!skill_name) {
      return NextResponse.json(
        { error: "skill_name is required" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("user_skills")
      .upsert(
        {
          user_id: user.id,
          skill_name: skill_name.trim(),
          proficiency: proficiency ?? "intermediate",
          years_used: years_used ?? null,
        },
        { onConflict: "user_id,skill_name" }
      )
      .select("*")
      .single();

    if (error) {
      console.error("[api/skills] POST error:", error);
      return NextResponse.json(
        { error: "Failed to add skill" },
        { status: 500 }
      );
    }

    return NextResponse.json({ skill: data });
  } catch (err) {
    console.error("[api/skills] POST error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
