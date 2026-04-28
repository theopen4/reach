import { Controller, Post, Body, Get, UseGuards, Request, Patch, Res, Query, HttpCode } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ConfigService } from '@nestjs/config';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private config: ConfigService,
  ) {}

  @Post('register')
  @Throttle({ global: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Register a new user' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ global: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Login with email and password' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  getMe(@Request() req) {
    return this.authService.getMe(req.user.id);
  }

  @Patch('onboarding')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Complete onboarding' })
  completeOnboarding(@Request() req, @Body() body: any) {
    return this.authService.completeOnboarding(req.user.id, body);
  }

  @Post('forgot-password')
  @Throttle({ global: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Send password reset email' })
  forgotPassword(@Body() body: { email: string }) {
    return this.authService.forgotPassword(body.email);
  }

  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password with token' })
  resetPassword(@Body() body: { token: string; password: string }) {
    return this.authService.resetPassword(body.token, body.password);
  }

  // LinkedIn OAuth
  @Get('linkedin')
  @UseGuards(AuthGuard('linkedin'))
  @ApiOperation({ summary: 'Initiate LinkedIn OAuth' })
  linkedinAuth() {
    // Passport handles the redirect
  }

  @Get('linkedin/callback')
  @UseGuards(AuthGuard('linkedin'))
  @ApiOperation({ summary: 'LinkedIn OAuth callback' })
  async linkedinCallback(@Request() req, @Res() res: Response) {
    try {
      const { token } = await this.authService.loginWithLinkedIn(req.user);
      const frontendUrl = this.config.get('FRONTEND_URL') || 'http://localhost:3000';
      res.redirect(`${frontendUrl}/auth/linkedin?token=${token}`);
    } catch {
      const frontendUrl = this.config.get('FRONTEND_URL') || 'http://localhost:3000';
      res.redirect(`${frontendUrl}/login?error=linkedin_failed`);
    }
  }
}
