import { Request, Response, NextFunction, CookieOptions } from 'express';
import { z } from 'zod';
import { AuthService } from '../services/auth.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export const registerSchema = z.object({
  shopName: z.string().min(2, 'Shop name must be at least 2 characters'),
  phone: z.string().min(10, 'Valid phone number required'),
  address: z.string().optional(),
  ownerName: z.string().min(2, 'Owner name must be at least 2 characters'),
  email: z.string().email('Valid email address required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const loginSchema = z.object({
  email: z.string().email('Valid email address required'),
  password: z.string().min(1, 'Password is required'),
});

/**
 * Dynamic cookie configuration:
 * In production (cross-domain e.g. Vercel <-> Render): secure: true, sameSite: 'none'
 * In development (localhost): secure: false, sameSite: 'lax'
 */
const getRefreshTokenCookieOptions = (maxAge = 7 * 24 * 60 * 60 * 1000): CookieOptions => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge,
  };
};

export class AuthController {
  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      // In production / web client, password-based registration is disabled
      if (process.env.NODE_ENV !== 'test') {
        res.status(403).json({
          data: null,
          error: {
            code: 'OAUTH_ONLY',
            message: 'Direct password registration is disabled. Please sign up using Google OAuth.',
          },
        });
        return;
      }

      const result = await AuthService.register(req.body);

      // Set refresh token in httpOnly cookie
      res.cookie('shoptrack_refresh_token', result.refreshToken, getRefreshTokenCookieOptions());

      res.status(201).json({
        data: {
          user: result.user,
          shop: result.shop,
          accessToken: result.accessToken,
        },
        error: null,
      });
    } catch (err) {
      next(err);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      // In production / web client, password-based login is disabled
      if (process.env.NODE_ENV !== 'test') {
        res.status(403).json({
          data: null,
          error: {
            code: 'OAUTH_ONLY',
            message: 'Direct password login is disabled. Please sign in using Google OAuth.',
          },
        });
        return;
      }

      const result = await AuthService.login(req.body.email, req.body.password);

      // Set refresh token in httpOnly cookie
      res.cookie('shoptrack_refresh_token', result.refreshToken, getRefreshTokenCookieOptions());

      res.status(200).json({
        data: {
          user: result.user,
          shop: result.shop,
          accessToken: result.accessToken,
        },
        error: null,
      });
    } catch (err) {
      next(err);
    }
  }

  static async googleAuth(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.googleAuth(req.body);

      if (result.isNewUser) {
        // New user without registered shop: return Google profile for form prefill
        res.status(200).json({
          data: {
            isNewUser: true,
            googleUser: result.googleUser,
          },
          error: null,
        });
        return;
      }

      // Set refresh token in httpOnly cookie
      res.cookie('shoptrack_refresh_token', result.refreshToken, getRefreshTokenCookieOptions());

      res.status(200).json({
        data: {
          isNewUser: false,
          user: result.user,
          shop: result.shop,
          accessToken: result.accessToken,
        },
        error: null,
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user?.userId) {
        res.status(401).json({
          data: null,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
        });
        return;
      }

      const result = await AuthService.updateProfile(req.user.userId, req.body);
      res.status(200).json({
        data: result,
        error: null,
      });
    } catch (err) {
      next(err);
    }
  }

  static async refreshToken(req: Request, res: Response, next: NextFunction) {
    try {
      const token = req.cookies?.shoptrack_refresh_token || req.body?.refreshToken;
      if (!token) {
        res.status(401).json({
          data: null,
          error: { code: 'NO_REFRESH_TOKEN', message: 'No refresh token provided' },
        });
        return;
      }

      const result = await AuthService.refreshToken(token);

      res.cookie('shoptrack_refresh_token', result.refreshToken, getRefreshTokenCookieOptions());

      res.status(200).json({
        data: {
          accessToken: result.accessToken,
          user: result.user,
          shop: result.shop,
        },
        error: null,
      });
    } catch (err) {
      next(err);
    }
  }

  static async logout(_req: Request, res: Response) {
    const isProd = process.env.NODE_ENV === 'production';
    res.clearCookie('shoptrack_refresh_token', {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
    });
    res.status(200).json({
      data: { message: 'Logged out successfully' },
      error: null,
    });
  }

  static async getMe(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.getMe(req.user!.userId);
      res.status(200).json({
        data: result,
        error: null,
      });
    } catch (err) {
      next(err);
    }
  }
}
