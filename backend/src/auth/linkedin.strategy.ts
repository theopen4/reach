import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-linkedin-oauth2';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LinkedInStrategy extends PassportStrategy(Strategy, 'linkedin') {
  private readonly logger = new Logger(LinkedInStrategy.name);

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
  ) {
    super({
      clientID: config.get('LINKEDIN_CLIENT_ID') || 'placeholder',
      clientSecret: config.get('LINKEDIN_CLIENT_SECRET') || 'placeholder',
      callbackURL: config.get('LINKEDIN_CALLBACK_URL') || 'http://localhost:3001/api/auth/linkedin/callback',
      scope: ['openid', 'profile', 'email'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: Function,
  ) {
    try {
      const email = profile.emails?.[0]?.value;
      const name = profile.displayName || `${profile.name?.givenName} ${profile.name?.familyName}`;
      const linkedinId = profile.id;

      if (!email) {
        return done(new Error('No email from LinkedIn'), null);
      }

      let user = await this.prisma.user.findUnique({ where: { email } });

      if (!user) {
        user = await this.prisma.user.create({
          data: {
            email,
            name,
            password: '',
            linkedinId,
            linkedinAccessToken: accessToken,
            linkedinConnected: true,
            avatar: profile.photos?.[0]?.value,
          },
        });

        await this.prisma.agent.createMany({
          data: [
            { name: 'ALPHA', status: 'ACTIVE', userId: user.id },
            { name: 'BETA', status: 'ACTIVE', userId: user.id },
            { name: 'GAMMA', status: 'INACTIVE', userId: user.id },
            { name: 'DELTA', status: 'INACTIVE', userId: user.id },
          ],
        });
      } else {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: {
            linkedinId,
            linkedinAccessToken: accessToken,
            linkedinConnected: true,
          },
        });
      }

      done(null, user);
    } catch (error) {
      this.logger.error('LinkedIn auth error:', error.message);
      done(error, null);
    }
  }
}
