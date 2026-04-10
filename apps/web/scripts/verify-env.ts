/**
 * Environment Variable Verification Script
 *
 * Checks that all required environment variables are set.
 * Run with: npx tsx apps/web/scripts/verify-env.ts
 */

const REQUIRED_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_APP_URL",
  "SUPABASE_SERVICE_KEY",
  "GEMINI_API_KEY",
];

const OPTIONAL_VARS = [
  "NEXT_PUBLIC_EXTENSION_ID",
  "GROQ_API_KEY",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "RESEND_API_KEY",
  "RESEND_FROM_EMAIL",
];

function main() {
  console.log("🔍 Verifying environment variables...\n");

  let allPresent = true;

  console.log("Required variables:");
  for (const varName of REQUIRED_VARS) {
    const value = process.env[varName];
    if (!value) {
      console.log(`  ❌ MISSING: ${varName}`);
      allPresent = false;
    } else {
      const masked = value.slice(0, 8) + "..." + value.slice(-4);
      console.log(`  ✅ ${varName} = ${masked}`);
    }
  }

  console.log("\nOptional variables:");
  for (const varName of OPTIONAL_VARS) {
    const value = process.env[varName];
    if (!value) {
      console.log(`  ⚠️  NOT SET: ${varName}`);
    } else {
      const masked = value.slice(0, 8) + "..." + value.slice(-4);
      console.log(`  ✅ ${varName} = ${masked}`);
    }
  }

  console.log("");

  if (allPresent) {
    console.log("✅ All required environment variables are set.\n");
    process.exit(0);
  } else {
    console.log(
      "❌ Some required environment variables are missing. Check your .env.local file.\n"
    );
    process.exit(1);
  }
}

main();
