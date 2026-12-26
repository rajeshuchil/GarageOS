import { z } from 'zod';

const envSchema = z.object({
  NEXT_PUBLIC_API_URL: z.url({ protocol: /^https?$/ }),
});

// Next.js replaces `process.env.NEXT_PUBLIC_...` while building, so the full name must be written.
const result = envSchema.safeParse({ NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL });
if (!result.success) {
  throw new Error(
    'NEXT_PUBLIC_API_URL is missing or is not a valid URL. Check the .env file in the project root.',
  );
}

export const env = result.data;
