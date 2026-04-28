import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private config: ConfigService) {
    const host = this.config.get('SMTP_HOST');
    const user = this.config.get('SMTP_USER');

    if (host && user && user !== 'your-email@gmail.com') {
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(this.config.get('SMTP_PORT') || 587),
        secure: false,
        auth: {
          user,
          pass: this.config.get('SMTP_PASS'),
        },
      });
      this.logger.log(`Email transport initialized (${host})`);
    } else {
      this.logger.warn('SMTP not configured — emails will be logged only');
    }
  }

  private async send(options: { to: string; subject: string; html: string }) {
    const from = this.config.get('EMAIL_FROM') || 'Reach <noreply@reach.dev>';

    if (!this.transporter) {
      this.logger.log(`[EMAIL MOCK] To: ${options.to} | Subject: ${options.subject}`);
      return { messageId: 'mock-' + Date.now() };
    }

    try {
      const info = await this.transporter.sendMail({ from, ...options });
      this.logger.log(`Email sent to ${options.to}: ${info.messageId}`);
      return info;
    } catch (error) {
      this.logger.error(`Email failed to ${options.to}:`, error.message);
    }
  }

  async sendWelcome(to: string, name: string) {
    return this.send({
      to,
      subject: 'Welcome to Reach 🚀',
      html: `
        <div style="font-family:Inter,sans-serif;max-width:600px;margin:0 auto;padding:40px 20px;background:#f6f6f8">
          <div style="background:white;border-radius:12px;padding:40px;border:1px solid #e2e8f0">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:32px">
              <div style="width:40px;height:40px;background:#5048e5;border-radius:8px;display:flex;align-items:center;justify-content:center">
                <span style="color:white;font-size:20px">🛡</span>
              </div>
              <span style="font-size:20px;font-weight:700;color:#0f172a">Reach</span>
            </div>
            <h1 style="font-size:24px;font-weight:700;color:#0f172a;margin:0 0 12px">Welcome, ${name}! 🎉</h1>
            <p style="color:#64748b;line-height:1.6;margin:0 0 24px">
              Your account is ready. Start automating your LinkedIn outreach with AI-powered campaigns.
            </p>
            <a href="${this.config.get('FRONTEND_URL')}/dashboard"
               style="display:inline-block;background:#5048e5;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
              Go to Dashboard →
            </a>
            <div style="margin-top:32px;padding-top:24px;border-top:1px solid #e2e8f0">
              <h3 style="font-size:14px;font-weight:600;color:#0f172a;margin:0 0 12px">Get started:</h3>
              <ul style="color:#64748b;font-size:14px;line-height:2;padding-left:20px;margin:0">
                <li>Connect your LinkedIn account</li>
                <li>Create your first campaign</li>
                <li>Let AI find and score leads for you</li>
              </ul>
            </div>
          </div>
          <p style="text-align:center;color:#94a3b8;font-size:12px;margin-top:20px">
            Reach · AI-powered LinkedIn sales automation
          </p>
        </div>
      `,
    });
  }

  async sendTeamInvite(to: string, inviterName: string, role: string) {
    const frontendUrl = this.config.get('FRONTEND_URL');
    const inviteLink = `${frontendUrl}/register?invite=${Buffer.from(to).toString('base64')}`;

    return this.send({
      to,
      subject: `${inviterName} invited you to join Reach`,
      html: `
        <div style="font-family:Inter,sans-serif;max-width:600px;margin:0 auto;padding:40px 20px;background:#f6f6f8">
          <div style="background:white;border-radius:12px;padding:40px;border:1px solid #e2e8f0">
            <div style="text-align:center;margin-bottom:32px">
              <div style="width:48px;height:48px;background:#5048e5;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:16px">
                <span style="color:white;font-size:24px">🛡</span>
              </div>
              <h1 style="font-size:22px;font-weight:700;color:#0f172a;margin:0">You're invited!</h1>
            </div>
            <p style="color:#64748b;line-height:1.6;margin:0 0 8px">
              <strong style="color:#0f172a">${inviterName}</strong> has invited you to join their Reach workspace as <strong style="color:#5048e5">${role}</strong>.
            </p>
            <p style="color:#64748b;line-height:1.6;margin:0 0 32px">
              Reach is an AI-powered LinkedIn sales automation platform. Accept this invitation to start collaborating.
            </p>
            <div style="text-align:center">
              <a href="${inviteLink}"
                 style="display:inline-block;background:#5048e5;color:white;padding:14px 32px;border-radius:6px;text-decoration:none;font-weight:600;font-size:15px">
                Accept Invitation →
              </a>
            </div>
            <p style="color:#94a3b8;font-size:12px;text-align:center;margin-top:24px">
              This invitation expires in 7 days. If you didn't expect this, you can ignore it.
            </p>
          </div>
        </div>
      `,
    });
  }

  async sendPasswordReset(to: string, name: string, resetToken: string) {
    const resetLink = `${this.config.get('FRONTEND_URL')}/reset-password?token=${resetToken}`;

    return this.send({
      to,
      subject: 'Reset your Reach password',
      html: `
        <div style="font-family:Inter,sans-serif;max-width:600px;margin:0 auto;padding:40px 20px;background:#f6f6f8">
          <div style="background:white;border-radius:12px;padding:40px;border:1px solid #e2e8f0">
            <h1 style="font-size:22px;font-weight:700;color:#0f172a;margin:0 0 16px">Reset your password</h1>
            <p style="color:#64748b;line-height:1.6;margin:0 0 24px">
              Hi ${name}, click the button below to reset your Reach password. This link expires in 1 hour.
            </p>
            <a href="${resetLink}"
               style="display:inline-block;background:#5048e5;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
              Reset Password →
            </a>
            <p style="color:#94a3b8;font-size:12px;margin-top:24px">
              If you didn't request this, ignore this email. Your password won't change.
            </p>
          </div>
        </div>
      `,
    });
  }

  async sendCampaignReport(to: string, name: string, campaign: { name: string; sent: number; replies: number; converted: number }) {
    const replyRate = campaign.sent > 0 ? ((campaign.replies / campaign.sent) * 100).toFixed(1) : '0';

    return this.send({
      to,
      subject: `Campaign Report: ${campaign.name}`,
      html: `
        <div style="font-family:Inter,sans-serif;max-width:600px;margin:0 auto;padding:40px 20px;background:#f6f6f8">
          <div style="background:white;border-radius:12px;padding:40px;border:1px solid #e2e8f0">
            <h1 style="font-size:20px;font-weight:700;color:#0f172a;margin:0 0 8px">Weekly Campaign Report</h1>
            <p style="color:#64748b;margin:0 0 28px">${campaign.name}</p>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-bottom:28px">
              ${[
                { label: 'Messages Sent', value: campaign.sent, color: '#5048e5' },
                { label: 'Replies', value: campaign.replies, color: '#10b981' },
                { label: 'Converted', value: campaign.converted, color: '#f59e0b' },
              ].map(s => `
                <div style="background:#f8fafc;border-radius:8px;padding:16px;text-align:center">
                  <div style="font-size:28px;font-weight:700;color:${s.color}">${s.value}</div>
                  <div style="font-size:12px;color:#64748b;margin-top:4px">${s.label}</div>
                </div>
              `).join('')}
            </div>
            <p style="color:#64748b;font-size:14px;margin:0">
              Reply rate this week: <strong style="color:#10b981">${replyRate}%</strong>
            </p>
            <div style="margin-top:24px">
              <a href="${this.config.get('FRONTEND_URL')}/analytics"
                 style="display:inline-block;background:#5048e5;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;font-size:14px">
                View Full Analytics →
              </a>
            </div>
          </div>
        </div>
      `,
    });
  }

  async sendNewReplyNotification(to: string, ownerName: string, leadName: string, company: string, preview: string) {
    return this.send({
      to,
      subject: `💬 ${leadName} replied to your message`,
      html: `
        <div style="font-family:Inter,sans-serif;max-width:600px;margin:0 auto;padding:40px 20px;background:#f6f6f8">
          <div style="background:white;border-radius:12px;padding:40px;border:1px solid #e2e8f0">
            <h1 style="font-size:20px;font-weight:700;color:#0f172a;margin:0 0 16px">New Reply from ${leadName}</h1>
            <p style="color:#64748b;margin:0 0 16px">${leadName} at <strong>${company}</strong> replied:</p>
            <div style="background:#f8fafc;border-left:3px solid #5048e5;padding:16px;border-radius:0 8px 8px 0;margin-bottom:24px">
              <p style="color:#334155;font-style:italic;margin:0">"${preview}"</p>
            </div>
            <a href="${this.config.get('FRONTEND_URL')}/inbox"
               style="display:inline-block;background:#5048e5;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
              View Conversation →
            </a>
          </div>
        </div>
      `,
    });
  }
}
