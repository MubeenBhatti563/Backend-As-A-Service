export interface ApiKeyContext {
  projectId: string;
  schemaName: string;
  role: 'anon' | 'service';
  apiKeyId: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    apiKeyContext?: ApiKeyContext;
  }
}
