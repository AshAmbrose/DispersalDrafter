'use server';

import { Resend } from 'resend';

export interface DraftSummaryPick {
  overall: number;
  teamName: string;
  playerName: string;
  position: string;
}

export interface DraftSummaryInput {
  draftName: string;
  commissionerEmail?: string;
  webhookUrl?: string;
  picks: DraftSummaryPick[];
}

/**
 * Server Action to trigger draft update notifications.
 * Uses Resend to send a professional draft summary email if configured.
 * Also supports Discord/Slack webhooks if provided.
 */
export async function sendDraftSummaryUpdateAction(input: DraftSummaryInput) {
  try {
    const hasEmailConfig = !!process.env.RESEND_API_KEY && !!input.commissionerEmail && input.commissionerEmail.includes('@');
    const hasWebhook = !!input.webhookUrl;

    if (!hasEmailConfig && !hasWebhook) {
      return { success: true, message: 'No notification endpoints active.' };
    }

    const sortedPicks = [...(input.picks || [])].sort((a, b) => a.overall - b.overall);
    const pickLines = sortedPicks.length > 0
      ? sortedPicks.map(p => `Pick #${p.overall}: ${p.teamName} selected ${p.playerName} (${p.position})`).join('\n')
      : 'No picks made yet.';

    const body = `Draft: ${input.draftName}\n\nPicks Made:\n${pickLines}\n\nTotal Picks Completed: ${sortedPicks.length}`;
    const subject = `Draft Update: ${input.draftName} (${sortedPicks.length} picks)`;

    // 1. Handle Webhook (if present)
    if (hasWebhook) {
      try {
        await fetch(input.webhookUrl!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: `**Draft Update: ${input.draftName}**\n${body.slice(0, 1900)}`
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
        to: input.commissionerEmail!,
        subject,
        text: body,
      });
    }

    return { success: true, message: 'Draft update processed.' };
  } catch (error: any) {
    console.error('Failed to process draft update:', error);
    return { success: false, error: error.message };
  }
}
