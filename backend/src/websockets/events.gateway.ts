import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/ws',
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(EventsGateway.name);
  private userSockets = new Map<string, string[]>(); // userId -> socketIds

  constructor(private jwtService: JwtService) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.split(' ')[1];

      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token);
      const userId = payload.sub;

      client.data.userId = userId;

      const existing = this.userSockets.get(userId) || [];
      this.userSockets.set(userId, [...existing, client.id]);

      client.join(`user:${userId}`);
      this.logger.log(`Client connected: ${client.id} (user: ${userId})`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    if (userId) {
      const sockets = (this.userSockets.get(userId) || []).filter(
        (id) => id !== client.id,
      );
      if (sockets.length === 0) {
        this.userSockets.delete(userId);
      } else {
        this.userSockets.set(userId, sockets);
      }
    }
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: Socket) {
    client.emit('pong', { time: Date.now() });
  }

  // Emit a new message notification to a user
  emitNewMessage(userId: string, data: {
    conversationId: string;
    leadName: string;
    preview: string;
  }) {
    this.server.to(`user:${userId}`).emit('new_message', data);
  }

  // Emit a lead scored notification
  emitLeadScored(userId: string, data: {
    leadId: string;
    leadName: string;
    score: number;
  }) {
    this.server.to(`user:${userId}`).emit('lead_scored', data);
  }

  // Emit agent status update
  emitAgentUpdate(userId: string, data: {
    agentId: string;
    agentName: string;
    status: string;
    action: string;
  }) {
    this.server.to(`user:${userId}`).emit('agent_update', data);
  }

  // Emit campaign progress
  emitCampaignProgress(userId: string, data: {
    campaignId: string;
    campaignName: string;
    sent: number;
    total: number;
  }) {
    this.server.to(`user:${userId}`).emit('campaign_progress', data);
  }

  // Emit notification
  emitNotification(userId: string, data: {
    type: 'success' | 'info' | 'warning' | 'error';
    title: string;
    message: string;
  }) {
    this.server.to(`user:${userId}`).emit('notification', data);
  }
}
