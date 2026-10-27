import bcrypt from 'bcryptjs';
import prisma from '../config/db';
import { AppError } from '../middleware/error.middleware';
import { TokenUtil } from '../utils/token';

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
      },
      shop: user.shop,
      accessToken,
      refreshToken,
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
      },
      shop: user.shop,
    };
  }
}
