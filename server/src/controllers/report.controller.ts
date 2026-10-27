import { Response, NextFunction } from 'express';
import prisma from '../config/db';
import { ReportService } from '../services/report.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { CustomerService } from '../services/customer.service';
import { MoneyUtil } from '../utils/money';

export class ReportController {
  static async getTopSelling(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { startDate, endDate, limit } = req.query;
      const result = await ReportService.getTopSellingItems(req.user!.shopId, {
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        limit: limit ? parseInt(limit as string, 10) : 20,
      });
      res.json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async getMostPurchased(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { startDate, endDate, limit } = req.query;
      const result = await ReportService.getMostPurchasedItems(req.user!.shopId, {
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        limit: limit ? parseInt(limit as string, 10) : 20,
      });
      res.json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async exportSalesCSV(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const sales = await prisma.sale.findMany({
        where: { shop_id: req.user!.shopId },
        include: {
          customer: true,
          creator: true,
          items: { include: { item: true } },
        },
        orderBy: { sold_at: 'desc' },
      });

      const headers = [
        'Invoice No',
        'Date & Time',
        'Customer Name',
        'Customer Phone',
        'Payment Type',
        'Total Amount (INR)',
        'Amount Paid (INR)',
        'Due Amount (INR)',
        'Total Profit (INR)',
        'Billed By',
      ];

      const rows = sales.map((s) => [
        s.invoice_no,
        s.sold_at.toISOString(),
        s.customer?.name || 'Walk-in',
        s.customer?.whatsapp_number || '-',
        s.payment_type,
        MoneyUtil.toNumber(s.total_amount),
        MoneyUtil.toNumber(s.amount_paid),
        MoneyUtil.toNumber(s.total_amount) - MoneyUtil.toNumber(s.amount_paid),
        MoneyUtil.toNumber(s.total_profit),
        s.creator?.name || s.created_by,
      ]);

      const csv = ReportService.generateCSV(headers, rows);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="sales_report_${Date.now()}.csv"`);
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }

  static async exportInventoryCSV(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const items = await prisma.item.findMany({
        where: { shop_id: req.user!.shopId },
        orderBy: { name: 'asc' },
      });

      const headers = [
        'Internal Code',
        'Barcode',
        'Item Name',
        'Unit',
        'Current Stock',
        'Purchase Cost (Avg)',
        'Selling Price',
        'Total Stock Value (Cost)',
        'Reorder Level',
        'Status',
      ];

      const rows = items.map((i) => {
        const stock = MoneyUtil.toNumber(i.stock_qty);
        const cost = MoneyUtil.toNumber(i.purchase_rate);
        return [
          i.internal_code,
          i.barcode || '',
          i.name,
          i.unit,
          stock,
          cost,
          MoneyUtil.toNumber(i.selling_rate),
          (stock * cost).toFixed(2),
          MoneyUtil.toNumber(i.reorder_level),
          i.is_active ? 'Active' : 'Inactive',
        ];
      });

      const csv = ReportService.generateCSV(headers, rows);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="inventory_${Date.now()}.csv"`);
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }

  static async exportCustomersCSV(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const list = await CustomerService.listCustomers(req.user!.shopId, { limit: 1000 });
      const headers = [
        'Customer Name',
        'WhatsApp Number',
        'Total Credit Sales',
        'Total Payments Made',
        'Pending Balance (Dues)',
        'Oldest Due Days',
        'Aging Category',
      ];

      const rows = list.customers.map((c) => [
        c.name,
        c.whatsappNumber,
        c.totalCreditSales,
        c.totalPayments,
        c.pendingBalance,
        c.dueDays,
        c.agingCategory,
      ]);

      const csv = ReportService.generateCSV(headers, rows);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="customer_dues_${Date.now()}.csv"`);
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }
}
