/**
 * AIRouter Fallback Test
 *
 * Tests that the AIRouter correctly falls back from Gemini to Groq
 * when Gemini fails with a quota/rate error.
 *
 * Usage: GROQ_API_KEY=your-key npx tsx test/ai-router.test.ts
 *
 * This test uses an INVALID Gemini key to trigger fallback,
 * and a VALID Groq key to verify the fallback succeeds.
 */

import { AIRouter } from '../ai';

const INVALID_GEMINI_KEY = 'invalid-key-for-testing-fallback';
const GROQ_API_KEY = process.env.GROQ_API_KEY;

async function testFallback(): Promise<void> {
  if (!GROQ_API_KEY) {
    console.log('⚠️  GROQ_API_KEY not set. Skipping live fallback test.');
    console.log('   Run with: GROQ_API_KEY=your-key npx tsx test/ai-router.test.ts');
    console.log('');
    console.log('Running structural tests only...');
    await testStructural();
    return;
  }

  console.log('Testing AIRouter Gemini → Groq fallback chain...');
  console.log('');

  const router = new AIRouter(INVALID_GEMINI_KEY, GROQ_API_KEY, 'gemini-2.5-flash-lite');

  // Test 1: generateText fallback
  console.log('Test 1: generateText with invalid Gemini key should fallback to Groq');
  try {
    const result = await router.generateText('Respond with exactly: "Hello from fallback"');
    console.log(`  ✅ Got response via Groq: "${result.slice(0, 60)}..."`);
  } catch (error) {
    console.error(`  ❌ FAILED: ${error}`);
    process.exit(1);
  }

  // Test 2: generateJSON fallback
  console.log('Test 2: generateJSON with invalid Gemini key should fallback to Groq');
  try {
    const result = await router.generateJSON<{ message: string }>(
      'Return a JSON object with a single key "message" and value "ok"'
    );
    if (result.message) {
      console.log(`  ✅ Got JSON via Groq: ${JSON.stringify(result)}`);
    } else {
      console.error(`  ❌ FAILED: unexpected JSON shape: ${JSON.stringify(result)}`);
      process.exit(1);
    }
  } catch (error) {
    console.error(`  ❌ FAILED: ${error}`);
    process.exit(1);
  }

  console.log('');
  console.log('All fallback tests passed ✅');
}

async function testStructural(): Promise<void> {
  // Test: AIRouter instantiates without error
  console.log('Test: AIRouter instantiation');
  try {
    const router = new AIRouter('fake-gemini', 'fake-groq', 'gemini-2.5-flash-lite');
    console.log('  ✅ AIRouter instantiated');
  } catch (error) {
    console.error(`  ❌ FAILED: ${error}`);
    process.exit(1);
  }

  // Test: Both methods exist
  console.log('Test: AIRouter has generateText and generateJSON methods');
  const router = new AIRouter('fake', 'fake', 'gemini-2.5-flash-lite');
  if (typeof router.generateText === 'function' && typeof router.generateJSON === 'function') {
    console.log('  ✅ Both methods exist');
  } else {
    console.error('  ❌ FAILED: missing methods');
    process.exit(1);
  }

  console.log('');
  console.log('Structural tests passed ✅');
}

testFallback().catch((err) => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
