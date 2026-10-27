import jwt from 'jsonwebtoken';
import { ENV } from '../config/env';

export interface TokenPayload {
  userId: string;
  shopId: string;
  role: string;
  email: string;
}

export class TokenUtil {
  static signAccessToken(payload: TokenPayload): string {
    return jwt.sign(payload, ENV.JWT_ACCESS_SECRET, {
      expiresIn: '15m',
    });
  }

  static signRefreshToken(payload: TokenPayload): string {
    return jwt.sign(payload, ENV.JWT_REFRESH_SECRET, {
      expiresIn: '7d',
    });
  }

  static verifyAccessToken(token: string): TokenPayload {
    return jwt.verify(token, ENV.JWT_ACCESS_SECRET) as TokenPayload;
  }

  static verifyRefreshToken(token: string): TokenPayload {
    return jwt.verify(token, ENV.JWT_REFRESH_SECRET) as TokenPayload;
  }
}
