import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import prisma from '../config/db';
import { ENV } from '../config/env';
import { AppError } from '../middleware/error.middleware';
import { TokenUtil } from '../utils/token';

const googleClient = new OAuth2Client(ENV.GOOGLE_CLIENT_ID);

export class AuthService {
  /**
   * Register a new shop and shopkeeper (owner)
   */
  static async register(data: {
    shopName: string;
    phone: string;
    address?: string;
    ownerName: string;
    email: string;
    password: string;
  }) {
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.password, salt);

    const result = await prisma.$transaction(async (tx) => {
      const shop = await tx.shop.create({
        data: {
          name: data.shopName,
          phone: data.phone,
          address: data.address || '',
          whatsapp_template: 'Hello {name}, this is a friendly reminder from {shop}. Your pending balance is ₹{amount}. Please pay at your convenience. Thank you!',
        },
      });

      const user = await tx.user.create({
        data: {
          shop_id: shop.id,
          name: data.ownerName,
          email: data.email,
          password_hash: passwordHash,
          role: 'OWNER',
        },
      });

      return { shop, user };
    });

    const tokenPayload = {
      userId: result.user.id,
      shopId: result.shop.id,
      role: result.user.role,
      email: result.user.email,
    };

    const accessToken = TokenUtil.signAccessToken(tokenPayload);
    const refreshToken = TokenUtil.signRefreshToken(tokenPayload);

    return {
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role,
        avatarUrl: result.user.avatar_url,
      },
      shop: result.shop,
      accessToken,
      refreshToken,
    };
  }

  /**
   * Login user with email and password
   */
  static async login(email: string, password: string) {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { shop: true },
    });

    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.password_hash) {
      throw new AppError(
        'This account was created using Google. Please sign in with Google.',
        401,
        'OAUTH_ACCOUNT'
      );
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const tokenPayload = {
      userId: user.id,
      shopId: user.shop_id,
      role: user.role,
      email: user.email,
    };

    const accessToken = TokenUtil.signAccessToken(tokenPayload);
    const refreshToken = TokenUtil.signRefreshToken(tokenPayload);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatar_url,
      },
      shop: user.shop,
      accessToken,
      refreshToken,
    };
  }

  /**
   * Google OAuth: Verify Google ID token and Login or Register
   */
  static async googleAuth(data: {
    credential: string;
    shopName?: string;
    phone?: string;
    address?: string;
    ownerName?: string;
  }) {
    if (!data.credential) {
      throw new AppError('Google credential token is required', 400, 'TOKEN_REQUIRED');
    }

    let payload: any = null;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: data.credential,
        audience: ENV.GOOGLE_CLIENT_ID || undefined,
      });
      payload = ticket.getPayload();
    } catch (err: any) {
      // In case audience check fails or token is invalid
      throw new AppError(
        `Google verification failed: ${err.message || 'Invalid or expired Google token'}`,
        401,
        'INVALID_GOOGLE_TOKEN'
      );
    }

    if (!payload || !payload.email) {
      throw new AppError('Google token did not contain an email address', 400, 'GOOGLE_AUTH_FAILED');
    }

    const email: string = payload.email.toLowerCase().trim();
    const googleName: string = payload.name || payload.given_name || email.split('@')[0];
    const googleId: string = payload.sub;
    const avatarUrl: string | undefined = payload.picture;

    // 1. Check if user already exists by google_id or email
    let user = await prisma.user.findFirst({
      where: {
        OR: [{ google_id: googleId }, { email }],
      },
      include: { shop: true },
    });

    if (user) {
      // Link Google ID or avatar if not yet attached
      if (!user.google_id || (!user.avatar_url && avatarUrl)) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            google_id: googleId,
            avatar_url: avatarUrl || user.avatar_url,
          },
          include: { shop: true },
        });
      }
    } else {
      // 2. New User -> If shopName is NOT provided, do not create store automatically!
      // Return isNewUser: true with the Google profile details for onboarding prefill.
      if (!data.shopName || !data.shopName.trim()) {
        return {
          isNewUser: true as const,
          googleUser: {
            email,
            name: data.ownerName?.trim() || googleName,
            googleId,
            avatarUrl: avatarUrl || null,
            credential: data.credential,
          },
        };
      }

      // If shopName IS provided, the user completed the onboarding form
      const shopName = data.shopName.trim();
      const phone = data.phone?.trim() || '0000000000';
      const address = data.address?.trim() || '';
      const ownerName = data.ownerName?.trim() || googleName;

      const created = await prisma.$transaction(async (tx) => {
        const shop = await tx.shop.create({
          data: {
            name: shopName,
            phone,
            address,
            whatsapp_template: 'Hello {name}, this is a friendly reminder from {shop}. Your pending balance is ₹{amount}. Please pay at your convenience. Thank you!',
          },
        });

        const newUser = await tx.user.create({
          data: {
            shop_id: shop.id,
            name: ownerName,
            email,
            google_id: googleId,
            avatar_url: avatarUrl || null,
            password_hash: null,
            role: 'OWNER',
          },
        });

        return { shop, user: newUser };
      });

      user = {
        ...created.user,
        shop: created.shop,
      };
    }

    const tokenPayload = {
      userId: user.id,
      shopId: user.shop_id,
      role: user.role,
      email: user.email,
    };

    const accessToken = TokenUtil.signAccessToken(tokenPayload);
    const refreshToken = TokenUtil.signRefreshToken(tokenPayload);

    return {
      isNewUser: false as const,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatar_url,
      },
      shop: user.shop,
      accessToken,
      refreshToken,
    };
  }

  /**
   * Update user profile (e.g. name)
   */
  static async updateProfile(userId: string, data: { name: string }) {
    if (!data.name || data.name.trim().length < 2) {
      throw new AppError('Name must be at least 2 characters long', 400, 'VALIDATION_ERROR');
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        name: data.name.trim(),
      },
      include: { shop: true },
    });

    return {
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        avatarUrl: updatedUser.avatar_url,
      },
      shop: updatedUser.shop,
    };
  }

  /**
   * Refresh access token using valid refresh token
   */
  static async refreshToken(refreshToken: string) {
    try {
      const payload = TokenUtil.verifyRefreshToken(refreshToken);
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        include: { shop: true },
      });

      if (!user) {
        throw new AppError('User not found', 401, 'USER_NOT_FOUND');
      }

      const tokenPayload = {
        userId: user.id,
        shopId: user.shop_id,
        role: user.role,
        email: user.email,
      };

      const newAccessToken = TokenUtil.signAccessToken(tokenPayload);
      const newRefreshToken = TokenUtil.signRefreshToken(tokenPayload);

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatarUrl: user.avatar_url,
        },
        shop: user.shop,
      };
    } catch {
      throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }
  }

  /**
   * Get current authenticated user profile and shop settings
   */
  static async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { shop: true },
    });

    if (!user) {
      throw new AppError('User not found', 404, 'NOT_FOUND');
    }

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatar_url,
      },
      shop: user.shop,
    };
  }
}
