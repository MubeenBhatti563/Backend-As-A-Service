import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Logger } from 'nestjs-pino';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { RedisService } from './infra/redis/redis.service';
import { RedisSessionStore } from './infra/redis/redis-session.store';
import { DEFAULT_SESSION_TTL_MS } from './modules/auth/constants/session.constants';
import { registerBigIntSerialization } from './common/utils/bigint-serializer.util';
import {
  applyDefaultSecurityHeaders,
  validateCsrfOrigin,
} from './common/utils/http-security.util';
import fastifyCookie from '@fastify/cookie';
import fastifySession from '@fastify/session';
import fastifyMultipart from '@fastify/multipart';

// Enable global BigInt JSON serialization
registerBigIntSerialization();

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  await app.register(fastifyMultipart, {
    limits: { fileSize: 50 * 1024 * 1024, files: 1, fields: 0 },
    throwFileSizeLimit: false,
  });

  app.setGlobalPrefix('api/v1');
  app.useLogger(app.get(Logger));

  const allowedOrigins = (
    process.env.CORS_ORIGINS ?? 'http://localhost:4000,http://127.0.0.1:4000'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
  });

  const configService = app.get(ConfigService);
  const redisService = app.get(RedisService);

  // Validate SESSION_SECRET and fail fast if missing or weak in production
  const sessionSecret = configService.get<string>('SESSION_SECRET');
  if (!sessionSecret || sessionSecret.trim() === '') {
    throw new Error(
      'SESSION_SECRET is missing. Set a cryptographically secure string in your environment.',
    );
  }
  if (process.env.NODE_ENV === 'production' && sessionSecret.length < 32) {
    throw new Error(
      'SESSION_SECRET must be at least 32 characters in production for cryptographic safety.',
    );
  }

  // Cookie configuration driven by environment variables for cross-origin deployment
  const cookieSameSite = (
    configService.get<string>('COOKIE_SAME_SITE') ??
    (process.env.NODE_ENV === 'production' ? 'none' : 'lax')
  ).toLowerCase() as 'lax' | 'strict' | 'none';

  const cookieSecure =
    configService.get<string>('COOKIE_SECURE') !== undefined
      ? configService.get<string>('COOKIE_SECURE') === 'true'
      : process.env.NODE_ENV === 'production' || cookieSameSite === 'none';

  // Swagger/OpenApi for API docs
  const config = new DocumentBuilder()
    .setTitle('AI-Featured Backend-as-a-Service (BaaS) Platform')
    .setDescription(
      'AI-powered Backend-as-a-Service platform providing authentication, database management, REST APIs, realtime communication, storage, server-side functions, and intelligent backend generation.\n\n' +
        '### Canonical Auth Strategy\n' +
        '- **Web/Dashboard Session Auth (Canonical)**: Stateful, HTTP-only secure cookie (`sessionId`) signed via Fastify Session, persisted in Redis with PostgreSQL metadata tracking. Created via `POST /api/v1/auth/login`.\n' +
        '- **API & Service Operations**: Bearer token (JWT) or API key (`x-api-key`) passed in headers for programmatic tenant and database interaction.',
    )
    .setVersion('1.0.0')
    .addCookieAuth('sessionId', {
      type: 'apiKey',
      in: 'cookie',
      name: 'sessionId',
      description: 'Session cookie managed by @fastify/session and stored in Redis',
    })
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Bearer token for programmatic API access',
      },
      'bearer-jwt',
    )
    .addApiKey(
      {
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key',
        description: 'Project API key for SDK client and tenant operations',
      },
      'api-key',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('/api/v1/docs', app, document);

  // 1. Fastify Cookie (Required dependency)
  await app.register(fastifyCookie);

  // 2. Fastify Session with RedisStore adapter
  await app.register(fastifySession, {
    secret: sessionSecret,
    cookieName: 'sessionId',
    store: new RedisSessionStore(redisService),
    saveUninitialized: false,
    rolling: false,
    cookie: {
      secure: cookieSecure,
      httpOnly: true,
      sameSite: cookieSameSite,
      maxAge: DEFAULT_SESSION_TTL_MS,
    },
  });

  // workers finish active jobs before exit
  app.enableShutdownHooks();

  const fastifyInstance = app.getHttpAdapter().getInstance();
  const isProduction = process.env.NODE_ENV === 'production';

  fastifyInstance.addHook('onRequest', async (req, reply) => {
    const check = validateCsrfOrigin(req, allowedOrigins);
    if (!check.allowed) {
      reply.code(403).send({
        statusCode: 403,
        error: 'Forbidden',
        message: check.reason,
      });
      return reply;
    }
  });

  fastifyInstance.addHook('onSend', async (req, reply) => {
    applyDefaultSecurityHeaders(req, reply, isProduction);
  });

  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}

void bootstrap();
