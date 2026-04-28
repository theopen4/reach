import {
  Controller,
  Post,
  Body,
  UseGuards,
  RawBodyRequest,
  Req,
  Headers,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { StripeService } from './stripe.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';

@Controller('stripe')
export class StripeController {
  private readonly logger = new Logger(StripeController.name);

  constructor(
    private stripeService: StripeService,
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  @Post('checkout')
  @UseGuards(JwtAuthGuard)
  async createCheckout(
    @Body() body: { plan: 'pro' | 'agency' },
    @CurrentUser() user: any,
  ) {
    const frontendUrl = this.config.get('FRONTEND_URL');
    const priceId = this.stripeService.getPriceId(body.plan);

    const { url, sessionId } = await this.stripeService.createCheckoutSession({
      userId: user.id,
      userEmail: user.email,
      priceId,
      plan: body.plan,
      successUrl: `${frontendUrl}/settings?tab=billing&success=true`,
      cancelUrl: `${frontendUrl}/settings?tab=billing`,
    });

    return { url, sessionId };
  }

  @Post('portal')
  @UseGuards(JwtAuthGuard)
  async createPortal(@CurrentUser() user: any) {
    const sub = await this.prisma.subscription.findUnique({
      where: { userId: user.id },
    });

    if (!sub?.stripeCustomerId) {
      throw new BadRequestException('No active subscription found');
    }

    const frontendUrl = this.config.get('FRONTEND_URL');
    const url = await this.stripeService.createBillingPortalSession({
      customerId: sub.stripeCustomerId,
      returnUrl: `${frontendUrl}/settings?tab=billing`,
    });

    return { url };
  }

  @Post('webhook')
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    const payload = req.rawBody;
    if (!payload) throw new BadRequestException('No raw body');

    const event = this.stripeService.constructWebhookEvent(payload, signature);
    if (!event) {
      this.logger.warn('Invalid webhook or Stripe not configured');
      return { received: true };
    }

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as any;
        const userId = session.metadata?.userId;
        const plan = session.metadata?.plan;

        if (userId && plan) {
          await this.prisma.subscription.upsert({
            where: { userId },
            create: {
              userId,
              plan: plan.toUpperCase(),
              status: 'ACTIVE',
              stripeCustomerId: session.customer,
              stripeSubscriptionId: session.subscription,
              currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
            update: {
              plan: plan.toUpperCase(),
              status: 'ACTIVE',
              stripeCustomerId: session.customer,
              stripeSubscriptionId: session.subscription,
              currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
          });
          this.logger.log(`Subscription activated for user ${userId}: ${plan}`);
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as any;
        await this.prisma.subscription.updateMany({
          where: { stripeSubscriptionId: subscription.id },
          data: { status: 'CANCELLED' },
        });
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as any;
        await this.prisma.subscription.updateMany({
          where: { stripeSubscriptionId: invoice.subscription },
          data: { status: 'PAST_DUE' },
        });
        break;
      }
    }

    return { received: true };
  }
}
