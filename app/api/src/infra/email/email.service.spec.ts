import { Test, TestingModule } from '@nestjs/testing';
import { EmailService } from './email.service';
import { getQueueToken } from '@nestjs/bullmq';
import { EMAIL_JOBS, EMAIL_QUEUE } from '../../workers/email-workers';

describe('EmailService', () => {
  let service: EmailService;
  let queueMock: {
    add: jest.Mock;
  };

  beforeEach(async () => {
    queueMock = {
      add: jest.fn().mockResolvedValue({ id: 'job_123' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: getQueueToken(EMAIL_QUEUE),
          useValue: queueMock,
        },
      ],
    }).compile();

    service = module.get<EmailService>(EmailService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendVerificationLink', () => {
    it('should add a verification email job to the email queue', async () => {
      const email = 'user@example.com';
      const token = 'verification_token_abc';

      await service.sendVerificationLink(email, token);

      expect(queueMock.add).toHaveBeenCalledTimes(1);
      expect(queueMock.add).toHaveBeenCalledWith(EMAIL_JOBS.VERIFICATION, {
        email,
        token,
      });
    });

    it('includes a project ID for tenant-user verification links', async () => {
      await service.sendVerificationLink(
        'user@example.com',
        'verification_token',
        'project-123',
      );

      expect(queueMock.add).toHaveBeenCalledWith(EMAIL_JOBS.VERIFICATION, {
        email: 'user@example.com',
        token: 'verification_token',
        projectId: 'project-123',
      });
    });

    it('should throw and log error if queue.add fails', async () => {
      const email = 'user@example.com';
      const token = 'verification_token_abc';
      const queueError = new Error('Redis connection lost');
      queueMock.add.mockRejectedValue(queueError);

      await expect(service.sendVerificationLink(email, token)).rejects.toThrow(
        'Redis connection lost',
      );
    });
  });

  describe('sendPasswordResetLink', () => {
    it('should add a password reset email job to the email queue', async () => {
      const email = 'user@example.com';
      const token = 'password_reset_token_xyz';

      await service.sendPasswordResetLink(email, token);

      expect(queueMock.add).toHaveBeenCalledTimes(1);
      expect(queueMock.add).toHaveBeenCalledWith(EMAIL_JOBS.PASSWORD_RESET, {
        email,
        token,
      });
    });

    it('includes a project ID for tenant-user password reset links', async () => {
      await service.sendPasswordResetLink(
        'user@example.com',
        'reset_token',
        'project-123',
      );

      expect(queueMock.add).toHaveBeenCalledWith(EMAIL_JOBS.PASSWORD_RESET, {
        email: 'user@example.com',
        token: 'reset_token',
        projectId: 'project-123',
      });
    });

    it('should throw and log error if queue.add fails', async () => {
      const email = 'user@example.com';
      const token = 'password_reset_token_xyz';
      const queueError = new Error('Redis queue full');
      queueMock.add.mockRejectedValue(queueError);

      await expect(service.sendPasswordResetLink(email, token)).rejects.toThrow(
        'Redis queue full',
      );
    });
  });

  describe('sendAccountDeletedNotice', () => {
    it('queues a deletion confirmation email', async () => {
      await service.sendAccountDeletedNotice('user@example.com');

      expect(queueMock.add).toHaveBeenCalledWith(EMAIL_JOBS.ACCOUNT_DELETED, {
        email: 'user@example.com',
      });
    });

    it('rejects when the queue cannot accept the email job', async () => {
      queueMock.add.mockRejectedValueOnce(new Error('Queue unavailable'));

      await expect(
        service.sendAccountDeletedNotice('user@example.com'),
      ).rejects.toThrow('Queue unavailable');
    });
  });
});
