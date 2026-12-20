import { AccountMode, AccountStatus } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../repositories/auth.repository';
import { AuthService } from './auth.service';

describe('AuthService local demo sign-in', () => {
  const token = 'local-demo-token-with-at-least-thirty-two-characters';
  const demoUser = {
    id: 'f18a597f-92ed-460d-8f75-6f8f531b9920',
    email: 'client@timvieclam.local',
    displayName: 'Tìm Việc Làm Demo Client',
    activeMode: AccountMode.CLIENT,
    accountStatus: AccountStatus.ACTIVE,
    emailVerifiedAt: new Date(),
    isAdmin: false,
  };

  function createService(overrides: Record<string, string> = {}) {
    const values: Record<string, string> = {
      LOCAL_DEMO_AUTH_ENABLED: 'true',
      LOCAL_DEMO_AUTH_TOKEN: token,
      APP_URL: 'http://localhost:3000',
      WEB_URL: 'http://localhost:3001',
      JWT_ACCESS_SECRET: 'unit-test-secret',
      JWT_ACCESS_TTL: '15m',
      AUTH_BRIDGE_SECRET: 'unit-test-bridge-secret-with-32-chars',
      ...overrides,
    };
    const config = {
      get: (key: string) => values[key],
      getOrThrow: (key: string) => values[key],
    } as unknown as ConfigService;
    const findUserByEmail = jest.fn().mockResolvedValue(demoUser);
    const createSession = jest.fn().mockResolvedValue({ id: 'session-demo' });
    const repository = {
      findUserByEmail,
      findOrCreateOAuthUser: jest.fn().mockResolvedValue(demoUser),
      createSession,
    } as unknown as AuthRepository;
    const signAsync = jest.fn().mockResolvedValue('signed-access-token');
    const jwt = { signAsync } as unknown as JwtService;
    const sendSignInOtp = jest
      .fn<Promise<void>, [string, string]>()
      .mockResolvedValue(undefined);
    const mail = { sendSignInOtp };
    const challenges = {
      issueGoogleNonce: jest.fn().mockResolvedValue('one-time-google-nonce'),
      consumeGoogleNonce: jest.fn().mockResolvedValue(true),
    };
    const googleTokens = {
      verify: jest.fn().mockResolvedValue({
        email: demoUser.email,
        displayName: demoUser.displayName,
      }),
    };
    return {
      service: new AuthService(
        repository,
        jwt,
        config,
        mail as never,
        challenges as never,
        googleTokens as never,
      ),
      findUserByEmail,
      createSession,
      signAsync,
      sendSignInOtp,
      challenges,
      googleTokens,
      repository: repository as unknown as { findOrCreateOAuthUser: jest.Mock },
    };
  }

  it('creates an application session for the seeded local account', async () => {
    const { service, findUserByEmail, createSession, signAsync } =
      createService();
    const result = await service.localDemoSignIn(token);

    expect(findUserByEmail).toHaveBeenCalledWith('client@timvieclam.local');
    expect(createSession).toHaveBeenCalledWith(
      demoUser.id,
      expect.any(String),
      expect.any(Date),
    );
    expect(signAsync).toHaveBeenCalled();
    expect(result.user).toMatchObject({
      email: demoUser.email,
      activeMode: 'CLIENT',
    });
    expect(result.accessToken).toBe('signed-access-token');
    expect(result.refreshToken).toEqual(expect.any(String));
  });

  it('does not expose the demo sign-in outside explicitly enabled loopback URLs', async () => {
    const { service } = createService({
      LOCAL_DEMO_AUTH_ENABLED: 'false',
      WEB_URL: 'https://example.com',
    });
    await expect(service.localDemoSignIn(token)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('rejects an invalid local demo token', async () => {
    const { service, findUserByEmail } = createService();
    await expect(service.localDemoSignIn('wrong-token')).rejects.toMatchObject({
      status: 401,
    });
    expect(findUserByEmail).not.toHaveBeenCalled();
  });

  it('does not issue access tokens when session creation loses an account-closure race', async () => {
    const { service, createSession, signAsync } = createService();
    createSession.mockResolvedValue(null);

    await expect(service.localDemoSignIn(token)).rejects.toMatchObject({
      status: 401,
    });
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('sends a sign-in OTP only when called with the shared bridge secret', async () => {
    const { service, sendSignInOtp } = createService();

    await expect(
      service.sendSignInOtpEmail(
        { email: ' Person@example.com ', otp: '123456' },
        'unit-test-bridge-secret-with-32-chars',
      ),
    ).resolves.toEqual({ sent: true });
    expect(sendSignInOtp).toHaveBeenCalledWith('person@example.com', '123456');
  });

  it('rejects OTP mail requests without the shared bridge secret', async () => {
    const { service, sendSignInOtp } = createService();

    await expect(
      service.sendSignInOtpEmail(
        { email: 'person@example.com', otp: '123456' },
        'wrong-bridge-secret',
      ),
    ).rejects.toMatchObject({ status: 401 });
    expect(sendSignInOtp).not.toHaveBeenCalled();
  });

  it('verifies Google ID tokens against a one-use backend-issued nonce before creating a session', async () => {
    const { service, challenges, googleTokens, repository, createSession } =
      createService();
    const result = await service.verifyMobileGoogleIdToken(
      'signed-google-id-token',
      'nonce',
    );

    expect(googleTokens.verify).toHaveBeenCalledWith(
      'signed-google-id-token',
      'nonce',
    );
    expect(challenges.consumeGoogleNonce).toHaveBeenCalledWith('nonce');
    expect(repository.findOrCreateOAuthUser).toHaveBeenCalledWith({
      email: demoUser.email,
      displayName: demoUser.displayName,
    });
    expect(result.refreshToken).toEqual(expect.any(String));
    expect(createSession).toHaveBeenCalled();
  });

  it('rejects replayed Google nonces', async () => {
    const { service, challenges, repository, createSession } = createService();
    challenges.consumeGoogleNonce.mockResolvedValue(false);

    await expect(
      service.verifyMobileGoogleIdToken('signed-token', 'spent-nonce'),
    ).rejects.toMatchObject({ status: 401 });
    expect(repository.findOrCreateOAuthUser).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
  });
});
