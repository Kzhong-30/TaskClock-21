import { Controller, Get } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { JobsService } from '../jobs/jobs.service';

@Controller('health')
export class HealthController {
  constructor(
    private dataSource: DataSource,
    @InjectQueue('jobs') private jobQueue: Queue,
    private jobsService: JobsService,
  ) {}

  @Get()
  async check() {
    const checks = {
      database: await this.checkDatabase(),
      queue: await this.checkQueue(),
    };

    const allHealthy = Object.values(checks).every(
      (),
    
      (c) => c.status === 'healthy' || c.status === 'degraded',
    );

    return {
      status: allHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      checks,
    };
  }

  private async checkDatabase() {
    try {
      await this.dataSource.query('SELECT 1');
      return {
        status: 'healthy',
        message: '数据库连接正常',
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        message: '数据库连接失败',
        error: error.message,
      };
    }
  }

ivate async checkQueue() {
    const useMemoryQueue = this.jobsService.isUsingMemoryQueue();

    if (useMemoryQueue) {
      const stats = this.jobsService.getInMemoryQueueStats();
      return {
        status: 'degraded',
        message: '使用内存队列运行',
        queueType: 'memory',
        stats,
      };
    }

    try {
      const counts = await this.jobQueue.getJobCounts();
      const repeatableJobs = await this.jobQueue.getRepeatableJobs();
const client = this.jobQueue.client;
      await client.ping();

      return {
        status: 'healthy',
        message: 'Bull队列运行正常',
        queueType: 'bull',
        stats: {
          waiting: counts.waiting || 0,
          active: counts.active || 0,
          completed: counts.completed || 0,
          failed: counts.failed || 0,
          delayed: counts.delayed || 0,
          repeatableJobs: repeatableJobs.length,
        },
      };
    } catch (error) {
      return {
        status: 'degraded',
        message: 'Bull队列不可用，已降级为内存队列',
        queueType: 'memory',
        error: error.message,
      };
    }
  }
}
