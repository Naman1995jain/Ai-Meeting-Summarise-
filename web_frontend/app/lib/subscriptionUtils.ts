// Utility functions for subscription management

export interface SubscriptionStatus {
  is_subscribed: boolean;
  subscription_status: string;
  subscription_start_date?: string;
  subscription_end_date?: string;
  stripe_customer_id?: string;
  year_subscription_start_date?: string;
  year_subscription_end_date?: string;
  year_stripe_customer_id?: string;
}

export interface TaskLimitCheck {
  can_create: boolean;
  reason: string;
  current_count: number;
  daily_limit?: number;
  subscription_link?: string;
}

export interface PaymentLink {
  payment_link: string;
  description: string;
}

export interface CustomerSubscription {
  customer_email: string;
  subscription_status: string;
  subscription_id: string | null;
  current_period_end: number | null;
  product_id: string | null;
}

export interface CustomerPortal {
  portal_url: string;
}

export class SubscriptionAPI {
  private static getHeaders(accessToken: string) {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    };
  }

  static async getSubscriptionStatus(accessToken: string): Promise<SubscriptionStatus> {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/status`, {
      method: 'GET',
      headers: this.getHeaders(accessToken),
    });

    if (!response.ok) {
      throw new Error(`Failed to get subscription status: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }

  static async checkTaskLimits(accessToken: string): Promise<TaskLimitCheck> {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/task-limits`, {
        method: 'GET',
        headers: this.getHeaders(accessToken),
      });

      if (!response.ok) {
        // Attempt to parse body for more detail
        let body = null;
        try { body = await response.json(); } catch (e) { body = await response.text().catch(() => null); }
        throw new Error(`Failed to check task limits: ${response.status} ${JSON.stringify(body)}`);
      }

      const data = await response.json();
      return data.data;
    } catch (err) {
      console.error("SubscriptionAPI.checkTaskLimits error:", err);
      // On network/CORS failure, return a permissive fallback so the UI can continue
      return { can_create: true, reason: "unknown", current_count: 0 } as TaskLimitCheck;
    }
  }

  static async checkCanCreateTask(accessToken: string): Promise<TaskLimitCheck> {
    return this.checkTaskLimits(accessToken);
  }

  static async getPaymentLink(): Promise<PaymentLink> {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/payment-link`, {
      method: 'GET',
    });

    if (!response.ok) {
      throw new Error(`Failed to get payment link: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }

  static async getYearlyPaymentLink(): Promise<PaymentLink> {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/yearly-payment-link`, {
      method: 'GET',
    });

    if (!response.ok) {
      throw new Error(`Failed to get yearly payment link: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }

  static async getPrice(productId?: string): Promise<{ price_id?: string; unit_amount?: number; currency?: string; interval?: string; display_price?: string } | null> {
    const url = new URL(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/price`);
    if (productId) url.searchParams.set('product_id', productId);

    const response = await fetch(url.toString(), { method: 'GET' });
    if (!response.ok) {
      console.warn('Failed to fetch price:', response.status);
      return null;
    }

    const data = await response.json();
    return data.data || null;
  }

  static async getYearlyPrice(): Promise<{ price_id?: string; unit_amount?: number; currency?: string; interval?: string; display_price?: string } | null> {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/yearly-price`, { 
      method: 'GET' 
    });
    
    if (!response.ok) {
      console.warn('Failed to fetch yearly price:', response.status);
      return null;
    }

    const data = await response.json();
    return data.data || null;
  }

  static async getDailyLimit(accessToken: string): Promise<{ daily_limit: number }> {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/daily-limit`, {
      method: 'GET',
      headers: this.getHeaders(accessToken),
    });

    if (!response.ok) {
      throw new Error(`Failed to get daily limit: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }

  static async getCustomerSubscription(accessToken: string): Promise<CustomerSubscription> {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/customer-subscription`, {
      method: 'GET',
      headers: this.getHeaders(accessToken),
    });

    if (!response.ok) {
      throw new Error(`Failed to get customer subscription: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }

  static async getCustomerPortal(accessToken: string): Promise<CustomerPortal> {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/customer-portal`, {
      method: 'GET',
      headers: this.getHeaders(accessToken),
    });

    if (!response.ok) {
      throw new Error(`Failed to get customer portal: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }

  static async updateDailyLimit(accessToken: string, limitValue: number): Promise<{ daily_limit: number }> {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/subscription/daily-limit`, {
      method: 'PUT',
      headers: this.getHeaders(accessToken),
      body: JSON.stringify({ limit_value: limitValue }),
    });

    if (!response.ok) {
      throw new Error(`Failed to update daily limit: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }
}

// Utility functions for error handling
export function isLimitError(error: any): boolean {
  return error?.response?.status === 429 || 
         (error?.message && error.message.includes('limit')) ||
         (error?.data && error.data.reason === 'daily_limit_reached');
}

export function extractLimitInfo(error: any): TaskLimitCheck | null {
  if (error?.data) {
    return error.data;
  }
  
  if (error?.response?.data?.data) {
    return error.response.data.data;
  }
  
  return null;
}