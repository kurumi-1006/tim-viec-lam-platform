import { Injectable, Logger } from '@nestjs/common';
import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter;
  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST');
    this.transporter = host
      ? nodemailer.createTransport({
          host,
          port: Number(this.config.get<string>('SMTP_PORT', '1025')),
          secure: false,
          auth: this.config.get<string>('SMTP_USER')
            ? {
                user: this.config.get<string>('SMTP_USER'),
                pass: this.config.get<string>('SMTP_PASSWORD'),
              }
            : undefined,
        })
      : null;
  }
  async send(to: string, subject: string, text: string, html?: string) {
    if (this.transporter) {
      await this.transporter.sendMail({
        from: this.config.get<string>(
          'MAIL_FROM',
          'Tìm Việc Làm <no-reply@timvieclam.local>',
        ),
        to,
        subject,
        text,
        ...(html ? { html } : {}),
      });
      return;
    }
    this.logger.warn(
      `Mail disabled; ${subject} for ${to}. Configure SMTP_HOST to deliver the message.`,
    );
  }

  async sendSignInOtp(to: string, otp: string) {
    if (!this.transporter) {
      throw new ServiceUnavailableException(
        'Email delivery is not configured.',
      );
    }
    const subject = 'Mã đăng nhập Tìm Việc Làm | Sign-in code';
    const safeOtp = otp.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };
      return entities[character] ?? character;
    });
    const text = [
      'Mã đăng nhập Tìm Việc Làm',
      `Mã xác minh của bạn là: ${otp}`,
      '',
      'Mã có hiệu lực trong 5 phút. Không chia sẻ mã này với bất kỳ ai.',
      'Nếu bạn không yêu cầu mã, hãy bỏ qua email này.',
      '',
      `Your Tìm Việc Làm sign-in code is: ${otp}`,
      'This code expires in 5 minutes. Never share it with anyone.',
    ].join('\n');
    const html = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>Mã đăng nhập Tìm Việc Làm</title>
  </head>
  <body style="margin:0;padding:0;background:#f3f6f8;color:#17232d;font-family:Inter,Segoe UI,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
      Mã đăng nhập Tìm Việc Làm của bạn có hiệu lực trong 5 phút.
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background:#f3f6f8;">
      <tr>
        <td align="center" style="padding:36px 16px;">
          <table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:560px;background:#ffffff;border:1px solid #e2e8ed;border-radius:18px;overflow:hidden;">
            <tr>
              <td style="height:6px;background:#0f766e;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:28px 32px 18px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="center" valign="middle" width="42" height="42" style="width:42px;height:42px;border-radius:13px;background:#0f766e;color:#ffffff;font-size:20px;font-weight:700;">T</td>
                    <td style="padding-left:12px;color:#14252b;font-size:19px;font-weight:700;letter-spacing:-.3px;">Tìm Việc Làm</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 34px;">
                <p style="margin:0 0 10px;color:#0f766e;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;">XÁC THỰC TÀI KHOẢN · ACCOUNT VERIFICATION</p>
                <h1 style="margin:0 0 12px;color:#16232c;font-size:26px;line-height:1.3;font-weight:700;">Mã đăng nhập của bạn</h1>
                <p style="margin:0;color:#596875;font-size:14px;line-height:1.75;">
                  Bạn vừa yêu cầu đăng nhập vào Tìm Việc Làm. Nhập mã bên dưới để tiếp tục.
                  <br><span style="color:#7b8791;">You requested a sign-in to Tìm Việc Làm. Enter the code below to continue.</span>
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin:24px 0 16px;background:#f0f8f6;border:1px solid #d5ebe5;border-radius:13px;">
                  <tr>
                    <td align="center" style="padding:20px 12px 19px;">
                      <div style="color:#657a75;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">MÃ XÁC MINH · VERIFICATION CODE</div>
                      <div style="padding:9px 0 1px 9px;color:#0f766e;font-family:Consolas,Menlo,monospace;font-size:36px;line-height:1.25;font-weight:700;letter-spacing:9px;">${safeOtp}</div>
                    </td>
                  </tr>
                </table>
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;">
                  <tr>
                    <td valign="middle" style="padding:7px 11px;border-radius:7px;background:#eef3f6;color:#435460;font-size:12px;font-weight:650;">Có hiệu lực trong 5 phút · Valid for 5 minutes</td>
                  </tr>
                </table>
                <p style="margin:0 0 18px;color:#344550;font-size:13px;line-height:1.7;">
                  Không chia sẻ mã này với bất kỳ ai. Tìm Việc Làm sẽ không yêu cầu bạn cung cấp mã qua điện thoại.
                  <br><span style="color:#73808a;">Never share this code. Tìm Việc Làm will never ask for it by phone.</span>
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-top:1px solid #e8edf0;">
                  <tr>
                    <td style="padding-top:16px;color:#7b8791;font-size:12px;line-height:1.65;">
                      Nếu bạn không yêu cầu mã này, hãy bỏ qua email. Tài khoản của bạn vẫn an toàn.
                      <br>If you did not request this code, you can ignore this email. Your account remains secure.
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <p style="margin:17px 0 0;color:#89949d;font-size:11px;line-height:1.65;text-align:center;">
            Email tự động từ Tìm Việc Làm · Vui lòng không trả lời email này.
            <br>Automated email from Tìm Việc Làm · Please do not reply.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
    await this.send(to, subject, text, html);
  }

  async verify() {
    if (!this.transporter) return false;
    return this.transporter.verify();
  }
}
