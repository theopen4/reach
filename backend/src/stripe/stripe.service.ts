import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private stripe: Stripe | null = null;

  constructor(private config: ConfigService) {
    const secretKey = this.config.get('STRIPE_SECRET_KEY');
    if (secretKey && !secretKey.includes('your-stripe')) {
      this.stripe = new Stripe(secretKey, { apiVersion: '2026-03-25.dahlia' });
      this.logger.log('Stripe client initialized');
    } else {
      this.logger.warn('STRIPE_SECRET_KEY not set — payments will be mocked');
    }
  }

  async createCheckoutSession(params: {
    userId: string;
    userEmail: string;
    priceId: string;
    plan: string;
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ url: string; sessionId: string }> {
    if (!this.stripe) {
      return {
        url: `${params.successUrl}?mock=true&plan=${params.plan}`,
        sessionId: 'mock_session_' + Date.now(),
      };
    }

    const session = await this.stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'subscription',
      customer_email: params.userEmail,
      line_items: [{ price: params.priceId, quantity: 1 }],
      success_url: params.successUrl + '?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: params.cancelUrl,
      metadata: { userId: params.userId, plan: params.plan },
      subscription_data: {
        metadata: { userId: params.userId, plan: params.plan },
      },
    });

    return { url: session.url!, sessionId: session.id };
  }

  async createBillingPortalSession(params: {
    customerId: string;
    returnUrl: string;
  }): Promise<string> {
    if (!this.stripe) {
      return params.returnUrl;
    }

    const session = await this.stripe.billingPortal.sessions.create({
      customer: params.customerId,
      return_url: params.returnUrl,
    });

    return session.url;
  }

  async cancelSubscription(subscriptionId: string): Promise<void> {
    if (!this.stripe) {
      this.logger.log(`[MOCK] Cancel subscription: ${subscriptionId}`);
      return;
    }
    await this.stripe.subscriptions.cancel(subscriptionId);
  }

  constructWebhookEvent(payload: Buffer, signature: string): Stripe.Event | null {
    if (!this.stripe) return null;
    const webhookSecret = this.config.get('STRIPE_WEBHOOK_SECRET');
    if (!webhookSecret || webhookSecret.includes('your-webhook')) return null;

    try {
      return this.stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (error) {
      this.logger.error('Webhook signature verification failed:', error.message);
      return null;
    }
  }

  getPriceId(plan: 'pro' | 'agency'): string {
    if (plan === 'pro') {
      return this.config.get('STRIPE_PRICE_PRO') || 'price_mock_pro';
    }
    return this.config.get('STRIPE_PRICE_AGENCY') || 'price_mock_agency';
  }
}
