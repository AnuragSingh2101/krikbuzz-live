import { z } from "zod";

const webEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().url().default("http://localhost:4000"),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

// Reference NEXT_PUBLIC_API_URL explicitly so Next.js can inline it for client bundles.
const parsed = webEnvSchema.safeParse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
});

if (!parsed.success) {
  throw new Error(
    `Invalid frontend environment variables: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`
  );
}

export const env: WebEnv = parsed.data;
