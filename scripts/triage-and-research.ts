import { SubmissionInputSchema } from "@nijina/schema";
import {
  evaluateSubmissionWithDecisionsApi,
  researchApprovedSubmission,
} from "@nijina/graph-engine";

const rawText = process.argv[2]?.trim();
const rawUrl = process.argv[3]?.trim() || undefined;

if (!rawText) {
  console.error(
    "Usage: tsx scripts/triage-and-research.ts <text> [sourceUrl]\n" +
      "Error: <text> argument is required and cannot be empty."
  );
  process.exit(1);
}

const input = SubmissionInputSchema.parse({
  text: rawText,
  sourceUrl: rawUrl,
  targetLiverIds: [],
});

const apiKey = process.env.GEMINI_API_KEY;
const triage = await evaluateSubmissionWithDecisionsApi(input, apiKey);
const research = await researchApprovedSubmission(input, triage, apiKey);

console.log(
  JSON.stringify(
    {
      input: triage.discardRawText ? { redacted: true } : input,
      triage,
      research,
    },
    null,
    2
  )
);
