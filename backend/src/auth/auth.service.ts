import { Injectable, UnauthorizedException, ConflictException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private emailService: EmailService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const hashed = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: hashed,
        name: dto.name,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${dto.name.replace(' ', '')}`,
      },
    });

    // Create default agents for new user
    await this.prisma.agent.createMany({
      data: [
        { name: 'ALPHA', status: 'ACTIVE', userId: user.id },
        { name: 'BETA', status: 'ACTIVE', userId: user.id },
        { name: 'GAMMA', status: 'INACTIVE', userId: user.id },
        { name: 'DELTA', status: 'INACTIVE', userId: user.id },
      ],
    });

    // Send welcome email (non-blocking)
    this.emailService.sendWelcome(user.email, user.name).catch(() => {});

    const token = this.generateToken(user.id, user.email);
    const { password, linkedinAccessToken, ...userResult } = user;

    return { user: userResult, token };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = this.generateToken(user.id, user.email);
    const { password, linkedinAccessToken, ...userResult } = user;

    return { user: userResult, token };
  }

  async loginWithLinkedIn(linkedinUser: any) {
    const token = this.generateToken(linkedinUser.id, linkedinUser.email);
    const { password, linkedinAccessToken, ...userResult } = linkedinUser;
    return { user: userResult, token };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new UnauthorizedException();
    const { password, linkedinAccessToken, ...result } = user;
    return result;
  }

  async completeOnboarding(userId: string, data: {
    industry?: string;
    companySize?: string;
    tone?: string;
    services?: string[];
    dailyLimit?: number;
  }) {
    await (this.prisma.user.update as any)({
      where: { id: userId },
      data: {
        onboardingComplete: true,
        linkedinConnected: true,
        outreachTone: data.tone || 'expert',
        services: data.services ? data.services.join(',') : null,
        dailyLimitDefault: data.dailyLimit ?? 15,
      },
    });
    return { success: true };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Always return success to prevent email enumeration
    if (!user) return { message: 'If this email exists, a reset link has been sent.' };

    const token = crypto.randomBytes(32).toString('hex');
    const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: token,
        resetTokenExpiry: expiry,
      },
    });

    await this.emailService.sendPasswordReset(user.email, user.name, token).catch(() => {});

    return { message: 'If this email exists, a reset link has been sent.' };
  }

  async resetPassword(token: string, newPassword: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: { gt: new Date() },
      },
    });

    if (!user) throw new NotFoundException('Invalid or expired token');

    const hashed = await bcrypt.hash(newPassword, 10);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashed,
        resetToken: null,
        resetTokenExpiry: null,
      },
    });

    return { message: 'Password reset successfully.' };
  }

  private generateToken(userId: string, email: string): string {
    return this.jwtService.sign({ sub: userId, email });
  }
}
