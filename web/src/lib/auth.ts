import { betterAuth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins';
import { getBetterAuthBaseUrl, getTrustedOrigins } from '@/lib/security';

const apiUrl = (
  process.env.WEB_API_INTERNAL_URL ??
  process.env.API_INTERNAL_URL ??
  'http://127.0.0.1:3000/api/v1'
).replace(/\/+$/, '');

let authInstance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  if (authInstance) return authInstance;
  authInstance = createAuth();
  return authInstance;
}

function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('BETTER_AUTH_SECRET must contain at least 32 characters.');
  }

  const baseURL = getBetterAuthBaseUrl();
  const socialProviders = {
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
  };

  return betterAuth({
    appName: 'Tìm Việc Làm',
    baseURL,
    secret,
    trustedOrigins: getTrustedOrigins(baseURL),
    socialProviders,
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 300,
        allowedAttempts: 5,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== 'sign-in') {
            throw new Error('Only sign-in email codes are enabled.');
          }
          const bridgeSecret = process.env.AUTH_BRIDGE_SECRET;
          if (!bridgeSecret || bridgeSecret.length < 32) {
            throw new Error('Sign-in email delivery is not configured.');
          }

          const response = await fetch(`${apiUrl}/auth/email-otp/send`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-auth-bridge-secret': bridgeSecret,
            },
            body: JSON.stringify({ email, otp }),
            cache: 'no-store',
            signal: AbortSignal.timeout(8000),
          });
          if (!response.ok) {
            throw new Error('Could not deliver the sign-in email.');
          }
        },
      }),
    ],
    account: { storeStateStrategy: 'cookie' },
    rateLimit: {
      enabled: true,
      window: 60,
      // E2E chạy nhiều trang cùng một địa chỉ loopback, nên dùng ngưỡng riêng
      // để tránh giới hạn kiểm thử chặn các luồng giao diện không liên quan.
      max: process.env.PLAYWRIGHT_TEST === 'true' ? 1000 : 60,
      customRules: {
        '/email-otp/send-verification-otp': { window: 60, max: 3 },
        '/sign-in/email-otp': { window: 60, max: 5 },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      cookieCache: {
        enabled: true,
        maxAge: 60 * 60 * 24,
        strategy: 'jwe',
        refreshCache: true,
      },
    },
  });
}
