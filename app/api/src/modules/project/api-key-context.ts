export interface ApiKeyContext {
  projectId: string;
  schemaName: string;
  role: 'anon' | 'authenticated' | 'service';
  apiKeyId: string;
  apiKeyRole?: 'anon' | 'service';
  userId?: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    apiKeyContext?: ApiKeyContext;
  }
}
