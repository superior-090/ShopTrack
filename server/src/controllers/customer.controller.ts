import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { CustomerService } from '../services/customer.service';
import { WhatsAppReminderService } from '../services/whatsapp.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export const createCustomerSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  whatsappNumber: z.string().min(10, 'Valid WhatsApp phone number is required'),
});

export const updateCustomerSchema = z.object({
  name: z.string().optional(),
  whatsappNumber: z.string().optional(),
});

export const recordPaymentSchema = z.object({
  amount: z.number().positive('Payment amount must be greater than 0'),
  method: z.string().default('CASH'),
  note: z.string().optional(),
  paidAt: z.string().optional(),
});

export class CustomerController {
  static async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { search, page, limit, hasDuesOnly, sortBy } = req.query;
      const result = await CustomerService.listCustomers(req.user!.shopId, {
        search: search as string,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 50,
        hasDuesOnly: hasDuesOnly === 'true',
        sortBy: sortBy as any,
      });
      res.json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const customer = await CustomerService.createCustomer(req.user!.shopId, req.body);
      res.status(201).json({ data: customer, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const customer = await CustomerService.updateCustomer(
        req.user!.shopId,
        req.params.id,
        req.body
      );
      res.json({ data: customer, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async getLedger(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const ledger = await CustomerService.getCustomerLedger(req.user!.shopId, req.params.id);
      res.json({ data: ledger, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async recordPayment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await CustomerService.recordPayment(
        req.user!.shopId,
        req.params.id,
        {
          ...req.body,
          paidAt: req.body.paidAt ? new Date(req.body.paidAt) : undefined,
        }
      );
      res.status(201).json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async getWhatsAppReminder(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const reminder = await WhatsAppReminderService.getCustomerReminder(
        req.user!.shopId,
        req.params.id
      );
      res.json({ data: reminder, error: null });
    } catch (err) {
      next(err);
    }
  }
}
