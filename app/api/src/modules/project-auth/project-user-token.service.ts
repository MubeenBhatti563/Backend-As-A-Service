import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';

export interface ProjectUserAccessClaims {
  sub: string;
  role: 'authenticated';
  type: 'project-access';
  jti: string;
  iss: 'baas-project-auth';
  aud: string;
  iat: number;
  exp: number;
}

@Injectable()
export class ProjectUserTokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  issueAccessToken(projectId: string, userId: string): Promise<string> {
    const accessSecret = this.getAccessSecret();
    return this.jwt.signAsync(
      {
        sub: userId,
        role: 'authenticated',
        type: 'project-access',
        jti: randomUUID(),
      },
      {
        secret: accessSecret,
        algorithm: 'HS256',
        issuer: 'baas-project-auth',
        audience: projectId,
        expiresIn: '15m',
      },
    );
  }

  async verifyAccessToken(
    token: string,
    projectId: string,
  ): Promise<ProjectUserAccessClaims> {
    try {
      const accessSecret = this.getAccessSecret();
      const payload = await this.jwt.verifyAsync<Record<string, unknown>>(
        token,
        {
          secret: accessSecret,
          algorithms: ['HS256'],
          issuer: 'baas-project-auth',
          audience: projectId,
        },
      );
      if (
        typeof payload.sub !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          payload.sub,
        ) ||
        payload.role !== 'authenticated' ||
        payload.type !== 'project-access' ||
        typeof payload.jti !== 'string' ||
        typeof payload.iat !== 'number' ||
        typeof payload.exp !== 'number'
      ) {
        throw new Error('Invalid project access-token claims');
      }
      return {
        sub: payload.sub,
        role: 'authenticated',
        type: 'project-access',
        jti: payload.jti,
        iss: 'baas-project-auth',
        aud: projectId,
        iat: payload.iat,
        exp: payload.exp,
      };
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired project access token',
      );
    }
  }

  private getAccessSecret() {
    const secret = this.config.getOrThrow<string>('PROJECT_AUTH_JWT_SECRET');
    if (secret.length < 32) {
      throw new Error('PROJECT_AUTH_JWT_SECRET must be at least 32 characters');
    }
    const platformSecrets = [
      this.config.get<string>('JWT_ACCESS_TOKEN_SECRET'),
      this.config.get<string>('JWT_REFRESH_TOKEN_SECRET'),
      this.config.get<string>('SESSION_SECRET'),
    ];
    if (platformSecrets.includes(secret)) {
      throw new Error(
        'PROJECT_AUTH_JWT_SECRET must be different from platform auth secrets',
      );
    }
    return secret;
  }
}
