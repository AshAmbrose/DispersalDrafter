
'use server';

import { generateDraftSummaryEmail, DraftSummaryInput } from '@/ai/flows/draft-email-flow';
import { Resend } from 'resend';

/**
 * Server Action to trigger draft update notifications.
 * Uses Resend to send a professional draft summary email if configured.
 * Also supports Discord/Slack webhooks as a free alternative.
 */
export async function sendDraftSummaryUpdateAction(input: DraftSummaryInput & { webhookUrl?: string }) {
  try {
    // Only proceed if we have at least one notification endpoint configured
    const hasEmailConfig = !!process.env.RESEND_API_KEY && !!input.commissionerEmail && input.commissionerEmail.includes('@');
    const hasWebhook = !!input.webhookUrl;

    if (!hasEmailConfig && !hasWebhook) {
      return { success: true, message: 'No notification endpoints active.' };
    }

    // Ensure input matches Genkit schema (commissionerEmail is required by schema)
    const summaryInput = {
      ...input,
      commissionerEmail: input.commissionerEmail || 'no-reply@dispersaldrafter.app'
    };

    const summary = await generateDraftSummaryEmail(summaryInput);
    
    // 1. Handle Webhook (Free and Easy)
    if (hasWebhook) {
      try {
        await fetch(input.webhookUrl!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: `**Draft Update: ${input.draftName}**\n${summary.body.slice(0, 1900)}`
          }),
        });
      } catch (webhookError) {
        console.error('Failed to send webhook:', webhookError);
      }
    }

    // 2. Handle Resend Email (Only if API Key and valid email is present)
    if (hasEmailConfig) {
      const apiKey = process.env.RESEND_API_KEY;
      const resend = new Resend(apiKey);
      await resend.emails.send({
        from: 'Dispersal Drafter <updates@dispersaldrafter.app>',
        to: input.commissionerEmail,
        subject: summary.subject,
        text: summary.body,
      });
    }

    return { success: true, message: 'Draft update processed.' };
  } catch (error: any) {
    console.error('Failed to process draft update:', error);
    return { success: false, error: error.message };
  }
}
