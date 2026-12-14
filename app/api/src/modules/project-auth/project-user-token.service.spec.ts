import { JwtService } from '@nestjs/jwt';
import { ProjectUserTokenService } from './project-user-token.service';

describe('ProjectUserTokenService', () => {
  const projectId = 'project-1';
  const userId = 'c0a80101-0000-4000-8000-000000000001';
  const secret = 'test-project-auth-signing-secret-that-is-long-enough';
  let tokens: ProjectUserTokenService;

  beforeEach(() => {
    const config = {
      getOrThrow: jest.fn().mockReturnValue(secret),
      get: jest.fn().mockReturnValue(undefined),
    };
    tokens = new ProjectUserTokenService(new JwtService(), config as never);
  });

  it('issues a short-lived access token scoped to one project and user', async () => {
    const token = await tokens.issueAccessToken(projectId, userId);

    await expect(
      tokens.verifyAccessToken(token, projectId),
    ).resolves.toMatchObject({
      sub: userId,
      role: 'authenticated',
      type: 'project-access',
      iss: 'baas-project-auth',
      aud: projectId,
    });
  });

  it('rejects tokens issued for another project', async () => {
    const token = await tokens.issueAccessToken(projectId, userId);

    await expect(
      tokens.verifyAccessToken(token, 'another-project'),
    ).rejects.toThrow('Invalid or expired project access token');
  });

  it('rejects tokens with a non-user role claim', async () => {
    const token = await new JwtService().signAsync(
      {
        sub: userId,
        role: 'service',
        type: 'project-access',
        jti: 'token-id',
      },
      {
        secret,
        algorithm: 'HS256',
        issuer: 'baas-project-auth',
        audience: projectId,
        expiresIn: '15m',
      },
    );

    await expect(tokens.verifyAccessToken(token, projectId)).rejects.toThrow(
      'Invalid or expired project access token',
    );
  });
});
