import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const email = z.string().trim().email().max(254);
const password = z.string().min(12).max(128);

export const projectUserSignupSchema = z.object({ email, password }).strict();

export class ProjectUserSignupDto extends createZodDto(
  projectUserSignupSchema,
) {}

export const projectUserSigninSchema = z
  .object({
    email,
    password: z.string().min(1).max(128),
  })
  .strict();

export class ProjectUserSigninDto extends createZodDto(
  projectUserSigninSchema,
) {}

export const projectUserRefreshSchema = z
  .object({ refreshToken: z.string().min(32).max(256) })
  .strict();

export class ProjectUserRefreshDto extends createZodDto(
  projectUserRefreshSchema,
) {}

export const projectUserLogoutSchema = z
  .object({ refreshToken: z.string().min(32).max(256) })
  .strict();

export class ProjectUserLogoutDto extends createZodDto(
  projectUserLogoutSchema,
) {}

export const projectUserEmailDtoSchema = z.object({ email }).strict();
export class ProjectUserEmailDto extends createZodDto(
  projectUserEmailDtoSchema,
) {}

export const projectUserEmailTokenDtoSchema = z
  .object({ token: z.string().min(32).max(256) })
  .strict();
export class ProjectUserEmailTokenDto extends createZodDto(
  projectUserEmailTokenDtoSchema,
) {}

export const projectUserPasswordResetDtoSchema = z
  .object({
    token: z.string().min(32).max(256),
    password,
  })
  .strict();
export class ProjectUserPasswordResetDto extends createZodDto(
  projectUserPasswordResetDtoSchema,
) {}
