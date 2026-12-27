import { SubmissionInputSchema } from "@nijina/schema";
import {
  evaluateSubmissionWithDecisionsApi,
  researchApprovedSubmission,
} from "@nijina/graph-engine";

const rawText =
  process.argv[2] ??
  "2026年12月24日の甲斐田晴とペトラの初コラボ弾き語り枠が公開されています！";
const rawUrl = process.argv[3] ?? "https://www.youtube.com/watch?v=example123";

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
