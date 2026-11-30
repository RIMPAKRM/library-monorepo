import 'dotenv/config';
import axios from 'axios';

/**
 * Standalone concurrency check against a RUNNING backend.
 * Fires 10 parallel loan requests for the same copy as the same reader.
 * Expected: exactly one 201, nine 409.
 *
 * Usage:  npx tsx scripts/parallel-loans.ts
 *         (env: API_URL, READER_EMAIL, READER_PASSWORD)
 */

const API_URL = process.env.API_URL || 'http://localhost:3000/api';
const READER_EMAIL = process.env.READER_EMAIL || 'reader@library.com';
const READER_PASSWORD = process.env.READER_PASSWORD || 'reader123';

async function main(): Promise<void> {
  console.log(`Target API: ${API_URL}`);
  console.log(`Reader:     ${READER_EMAIL}\n`);

  // 1. Login
  const loginRes = await axios.post(`${API_URL}/auth/login`, {
    email: READER_EMAIL,
    password: READER_PASSWORD,
  });
  const accessToken: string = loginRes.data.data.accessToken;
  const headers = { Authorization: `Bearer ${accessToken}` };
  console.log('✅ Logged in');

  // 2. Find a book with an available copy
  const booksRes = await axios.get(`${API_URL}/books`, { headers, params: { limit: 100 } });
  const books = booksRes.data.data.data as Array<{
    id: string;
    title: string;
    copies?: Array<{ id: string; status: string }>;
  }>;

  const book = books.find((b) => b.copies?.some((c) => c.status === 'AVAILABLE'));
  if (!book) {
    console.error('❌ No book with an available copy found. Run `npm run db:seed` first.');
    process.exit(1);
  }
  const copy = book.copies!.find((c) => c.status === 'AVAILABLE')!;
  console.log(`✅ Using copy ${copy.id} of "${book.title}"\n`);

  // 3. Fire 10 parallel loan requests
  const results = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      axios
        .post(`${API_URL}/loans`, { copyId: copy.id }, { headers, validateStatus: () => true })
        .then((res) => ({ index: i + 1, status: res.status })),
    ),
  );

  // 4. Report
  const counts = new Map<number, number>();
  for (const r of results) {
    counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
    console.log(`  request #${r.index}: ${r.status}`);
  }

  console.log('\nSummary:');
  for (const [status, count] of [...counts.entries()].sort()) {
    console.log(`  ${status}: ${count}`);
  }

  const created = counts.get(201) ?? 0;
  const conflicts = counts.get(409) ?? 0;

  if (created === 1 && conflicts === 9) {
    console.log('\n✅ PASS: one 201, nine 409 — the race is handled correctly');
  } else {
    console.log('\n❌ FAIL: expected one 201 and nine 409');
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('❌ Script failed:', error.response?.data ?? error.message);
  process.exit(1);
});
