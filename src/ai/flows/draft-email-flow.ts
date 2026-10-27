
'use server';
/**
 * @fileOverview A flow to generate a summary email for the draft commissioner.
 *
 * - generateDraftSummaryEmail - A function that formats the draft summary as a plain text email.
 * - DraftSummaryInput - The input type for the summary generator.
 * - DraftSummaryOutput - The return type for the summary generator.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const DraftSummaryInputSchema = z.object({
  draftName: z.string().describe('The name of the fantasy draft.'),
  commissionerEmail: z.string().email().describe('The email of the commissioner.'),
  picks: z.array(z.object({
    overall: z.number(),
    teamName: z.string(),
    playerName: z.string(),
    position: z.string(),
  })).describe('The list of picks made so far.'),
});
export type DraftSummaryInput = z.infer<typeof DraftSummaryInputSchema>;

const DraftSummaryOutputSchema = z.object({
  subject: z.string().describe('Email subject line.'),
  body: z.string().describe('The formatted plain-text email body.'),
});
export type DraftSummaryOutput = z.infer<typeof DraftSummaryOutputSchema>;

const prompt = ai.definePrompt({
  name: 'draftSummaryPrompt',
  input: { schema: DraftSummaryInputSchema },
  output: { schema: DraftSummaryOutputSchema },
  prompt: `You are an expert sports data analyst. 

Generate a clean, professional, and simple plain-text email summary for a fantasy draft commissioner. 

Draft Name: {{{draftName}}}
Recipient: {{{commissionerEmail}}}

The email body should list every pick made so far in the following format:
Pick #[Overall Number]: [Team Name] selected [Player Name] ([Position])

Ensure the picks are listed in numerical order. At the end, include a brief summary line of how many picks have been completed.

Do not use Markdown formatting in the body, just plain text with line breaks.`,
});

export const generateDraftSummaryEmail = ai.defineFlow(
  {
    name: 'generateDraftSummaryEmail',
    inputSchema: DraftSummaryInputSchema,
    outputSchema: DraftSummaryOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);
