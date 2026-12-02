import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: z.string().min(1, 'Password is required').max(128),
});

export const registerOrganizationSchema = z.object({
  // User details
  firstName: z.string().trim().min(2, 'First name is required').max(100),
  lastName: z.string().trim().min(2, 'Last name is required').max(100),
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phoneNumber: z.string().trim().max(50).optional(),
  // Organization details
  organizationName: z.string().trim().min(3, 'Organization name must be at least 3 characters').max(200),
  organizationType: z.enum(['MUNICIPALITY', 'PRIVATE_COMPANY']),
  registrationNumber: z.string().trim().min(2, 'Registration number is required').max(100),
  taxNumber: z.string().trim().max(100).optional(),
  organizationEmail: z.string().trim().email('Enter a valid organization email').max(254),
  organizationPhone: z.string().trim().min(5, 'Organization phone number is required').max(50),
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(2).max(100).optional(),
  lastName: z.string().trim().min(2).max(100).optional(),
  phoneNumber: z.string().trim().max(50).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterOrganizationInput = z.infer<typeof registerOrganizationSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
