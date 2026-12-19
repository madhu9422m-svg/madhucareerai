
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function cleanText(value: unknown, max = 500): string {
  return typeof value === "string"
    ? value.trim().slice(0, max)
    : "";
}

function cleanStringArray(
  value: unknown,
  maxItems = 50,
  maxLength = 300
): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

function cleanRecords(
  value: unknown,
  fields: Record<string, number>,
  arrayFields: string[] = []
): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];

  return value.slice(0, 50).map((item) => {
    const source =
      item && typeof item === "object" && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : {};

    const output: Record<string, unknown> = {};

    for (const [field, maxLength] of Object.entries(fields)) {
      output[field] = cleanText(source[field], maxLength);
    }

    for (const field of arrayFields) {
      output[field] = cleanStringArray(source[field]);
    }

    return output;
  });
}

function validateAndCleanProfile(
  profile: unknown
): Record<string, unknown> | null {
  if (
    !profile ||
    typeof profile !== "object" ||
    Array.isArray(profile)
  ) {
    return null;
  }

  const source = profile as Record<string, unknown>;

  if (
    !source.personal ||
    typeof source.personal !== "object" ||
    Array.isArray(source.personal) ||
    !source.skills ||
    typeof source.skills !== "object" ||
    Array.isArray(source.skills)
  ) {
    return null;
  }

  const personal = source.personal as Record<string, unknown>;
  const skills = source.skills as Record<string, unknown>;

  return {
    personal: {
      name: cleanText(personal.name, 150),
      email: cleanText(personal.email, 254),
      phone: cleanText(personal.phone, 40),
      city: cleanText(personal.city, 100),
      country: cleanText(personal.country, 100),
    },

    education: cleanRecords(source.education, {
      degree: 150,
      branch: 150,
      institution: 250,
      graduation_year: 20,
    }),

    experience: cleanRecords(
      source.experience,
      {
        company: 200,
        job_title: 150,
        start_date: 40,
        end_date: 40,
      },
      ["responsibilities"]
    ),

    skills: {
      explicitly_listed: cleanStringArray(
        skills.explicitly_listed
      ),
      project_evidenced: cleanStringArray(
        skills.project_evidenced
      ),
      learning_or_training: cleanStringArray(
        skills.learning_or_training
      ),
      uncertain: cleanStringArray(skills.uncertain),
    },

    projects: cleanRecords(
      source.projects,
      {
        name: 150,
        description: 1500,
      },
      ["technologies"]
    ),

    certifications: cleanRecords(source.certifications, {
      name: 200,
      provider: 200,
      year: 20,
    }),

    career_interests: cleanStringArray(
      source.career_interests
    ),

    missing_or_unclear: cleanStringArray(
      source.missing_or_unclear
    ),
  };
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Sign in required." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const { resumeId, profile } = body ?? {};

    if (
      typeof resumeId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        resumeId
      )
    ) {
      return NextResponse.json(
        { error: "A valid resume ID is required." },
        { status: 400 }
      );
    }

    const cleanedProfile = validateAndCleanProfile(profile);

    if (!cleanedProfile) {
      return NextResponse.json(
        {
          error:
            "Invalid profile. Personal information and skills must be provided as objects.",
        },
        { status: 400 }
      );
    }

    // The database function performs all confirmation writes
    // in one transaction and checks resume ownership.
    const { data, error } = await supabase.rpc(
      "confirm_candidate_profile",
      {
        p_resume_id: resumeId,
        p_profile: cleanedProfile,
      }
    );

    if (error) {
      console.error("Candidate profile confirmation failed:", error);

      return NextResponse.json(
        {
          error:
            "Could not confirm your profile. Please check your database permissions and try again.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      data,
      message:
        "Your reviewed candidate profile has been confirmed and saved.",
    });
  } catch (error) {
    console.error("Profile confirmation error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not confirm profile.",
      },
      { status: 500 }
    );
  }
}
