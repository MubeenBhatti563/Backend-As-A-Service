import {
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3ObjectStore } from './s3-object.store';

describe('S3ObjectStore', () => {
  const configValues: Record<string, string> = {
    STORAGE_ENDPOINT: 'http://127.0.0.1:9000',
    STORAGE_REGION: 'us-east-1',
    STORAGE_BUCKET: 'baas-objects',
    STORAGE_ACCESS_KEY_ID: 'baasminio',
    STORAGE_SECRET_ACCESS_KEY: 'baasminio-password',
  };

  const config = {
    get: jest.fn((key: string) => configValues[key]),
  } as unknown as ConfigService;

  let store: S3ObjectStore;

  beforeEach(() => {
    jest.clearAllMocks();
    store = new S3ObjectStore(config);
  });

  afterEach(() => {
    store.onModuleDestroy();
  });

  it('creates the configured bucket if HeadBucket returns 404 on init', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce({
        $metadata: { httpStatusCode: 404 },
        name: 'NotFound',
      })
      .mockResolvedValueOnce({});
    (
      store as unknown as { client: { send: jest.Mock; destroy: jest.Mock } }
    ).client.send = send;

    await expect(store.onModuleInit()).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('throws NotFoundException when MinIO reports a missing object key', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce({
        $metadata: { httpStatusCode: 404 },
        name: 'NoSuchKey',
      });
    (
      store as unknown as { client: { send: jest.Mock; destroy: jest.Mock } }
    ).client.send = send;

    await expect(store.download('proj/bucket/missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws ServiceUnavailableException when MinIO is unreachable on download', async () => {
    const send = jest.fn().mockRejectedValueOnce(new Error('ECONNREFUSED'));
    (
      store as unknown as { client: { send: jest.Mock; destroy: jest.Mock } }
    ).client.send = send;

    await expect(store.download('proj/bucket/file')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('throws InternalServerErrorException when object storage returns an empty body', async () => {
    const send = jest.fn().mockResolvedValueOnce({ Body: undefined });
    (
      store as unknown as { client: { send: jest.Mock; destroy: jest.Mock } }
    ).client.send = send;

    await expect(store.download('proj/bucket/empty')).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });
});
