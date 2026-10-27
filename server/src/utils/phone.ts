export class PhoneUtil {
  /**
   * Validate and standardize Indian WhatsApp/Phone number to E.164 format (+91XXXXXXXXXX)
   */
  static formatToE164(phone: string): string {
    // Strip non-digits except leading +
    const cleaned = phone.replace(/[^\d+]/g, '');
    
    // If starts with +91 and has 10 digits following
    if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
      return cleaned;
    }
    
    // If starts with 91 without plus
    if (/^91[6-9]\d{9}$/.test(cleaned)) {
      return `+${cleaned}`;
    }
    
    // If starts with 0
    if (/^0[6-9]\d{9}$/.test(cleaned)) {
      return `+91${cleaned.slice(1)}`;
    }
    
    // If 10 digits starting with 6, 7, 8, or 9
    if (/^[6-9]\d{9}$/.test(cleaned)) {
      return `+91${cleaned}`;
    }

    throw new Error('Invalid Indian phone number. Please enter a valid 10-digit mobile number.');
  }

  /**
   * Check if a phone string is valid
   */
  static isValidIndianMobile(phone: string): boolean {
    try {
      this.formatToE164(phone);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get raw number for wa.me link (e.g. 919876543210 without plus)
   */
  static getWhatsAppCleanNumber(phone: string): string {
    const e164 = this.formatToE164(phone);
    return e164.replace('+', '');
  }
}
