import { Injectable, NotFoundException, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Job } from '../entities/job.entity';
import { JobLog } from '../entities/job-log.entity';
import { InjectQueue } from '@nestjs/bull';
import { Queue, Job as BullJob } from 'bull';
import * as cronParser from 'cron-parser';
import { CreateJobDto } from '../dto/create-job.dto';

interface InMemoryJob {
  id: string;
  jobId: string;
  payload: any;
  timeout: NodeJS.Timeout;
  cronExpression: string;
  timezone: string;
}

@Injectable()
export class JobsService implements OnModuleInit {
  private readonly logger = new Logger(JobsService.name);
  private useMemoryQueue = false;
  private inMemoryJobs: Map<string, InMemoryJob> = new Map();
  private readonly jobTimeout: number;
  private readonly maxRetries: number;
  private readonly retryDelay: number;

  constructor(
    @InjectRepository(Job)
    private jobRepository: Repository<Job>,
    @InjectRepository(JobLog)
    private jobLogRepository: Repository<JobLog>,
    @InjectQueue('jobs')
    private jobQueue: Queue,
    private configService: ConfigService,
  ) {
    this.jobTimeout = this.configService.get('JOB_TIMEOUT', 300000);
    this.maxRetries = this.configService.get('JOB_MAX_RETRIES', 3);
    this.retryDelay = this.configService.get('JOB_RETRY_DELAY', 5000);
  }

  async onModuleInit() {
    await this.checkRedisConnection();
    this.logger.log('🔄 系统启动，恢复定时任务...');
    await this.restoreScheduledJobs();
    this.logger.log('✅ 定时任务恢复完成');
  }

  private async checkRedisConnection() {
    try {
      const client = this.jobQueue.client;
      await client.ping();
      this.logger.log('✅ Redis 连接正常，使用 Bull 队列');
      this.useMemoryQueue = false;
    } catch (error) {
      this.logger.warn('⚠️ Redis 不可用，自动降级为内存队列');
      this.useMemoryQueue = true;
    }
  }

  async restoreScheduledJobs() {
    try {
      const enabledJobs = await this.jobRepository.find({
        where: { isEnabled: true },
      });

      this.logger.log(`🔄 恢复 ${enabledJobs.length} 个定时任务`);

      for (const job of enabledJobs) {
        await this.scheduleJob(job);
      }
    } catch (error) {
      this.logger.error('恢复定时任务失败:', error);
    }
  }

  async createJob(createJobDto: CreateJobDto) {
    const job = this.jobRepository.create({
      ...createJobDto,
      isEnabled: createJobDto.isEnabled ?? true,
      timezone: createJobDto.timezone ?? 'Asia/Shanghai',
    });
    job.nextRunAt = this.getNextRunTime(job.cronExpression, job.timezone);
    const savedJob = await this.jobRepository.save(job);
    
    if (savedJob.isEnabled) {
      await this.scheduleJob(savedJob);
    }
    
    return savedJob;
  }

  async getJobs() {
    const jobs = await this.jobRepository.find();
    return jobs.map((job) => ({
      ...job,
      nextRunAt: this.getNextRunTime(job.cronExpression, job.timezone),
    }));
  }

  async getJobById(id: string) {
    const job = await this.jobRepository.findOne({ where: { id } });
    if (!job) {
      throw new NotFoundException('任务不存在');
    }
    return job;
  }

  async toggleJob(id: string) {
    const job = await this.getJobById(id);
    job.isEnabled = !job.isEnabled;
    
    if (job.isEnabled) {
      await this.scheduleJob(job);
    } else {
      await this.removeScheduledJob(job.id);
    }
    
    return this.jobRepository.save(job);
  }

  async triggerJob(id: string) {
    const job = await this.getJobById(id);
    
    if (this.useMemoryQueue) {
      await this.executeJobWithRetry(job.id, job.payload, 0);
    } else {
      await this.jobQueue.add(
        { jobId: job.id, payload: job.payload },
        {
          attempts: this.maxRetries,
          backoff: {
            type: 'exponential',
            delay: this.retryDelay,
          },
          timeout: this.jobTimeout,
        },
      );
    }
    
    return { message: '任务已触发' };
  }

  async deleteJob(id: string) {
    await this.getJobById(id);
    await this.removeScheduledJob(id);
    await this.jobRepository.delete(id);
    return { message: '任务已删除' };
  }

  async getJobLogs(jobId: string, page: number = 1, limit: number = 10) {
    const [logs, total] = await this.jobLogRepository.findAndCount({
      where: { jobId },
      order: { startTime: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return {
      data: logs,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async createJobLog(jobLogDto: Partial<JobLog>) {
    const jobLog = this.jobLogRepository.create(jobLogDto);
    return this.jobLogRepository.save(jobLog);
  }

  async updateJobLog(id: string, jobLogDto: Partial<JobLog>) {
    await this.jobLogRepository.update(id, jobLogDto);
    return this.jobLogRepository.findOne({ where: { id } });
  }

  private getNextRunTime(cronExpression: string, timezone: string): Date {
    try {
      const interval = cronParser.parseExpression(cronExpression, {
        tz: timezone,
      });
      return interval.next().toDate();
    } catch {
      return null;
    }
  }

  private async scheduleJob(job: Job) {
    await this.removeScheduledJob(job.id);
    
    if (this.useMemoryQueue) {
      this.scheduleInMemoryJob(job);
    } else {
      try {
        await this.jobQueue.add(
          { jobId: job.id, payload: job.payload },
          {
            repeat: {
              cron: job.cronExpression,
              tz: job.timezone,
            },
            jobId: job.id,
            attempts: this.maxRetries,
            backoff: {
              type: 'exponential',
              delay: this.retryDelay,
            },
            timeout: this.jobTimeout,
          },
        );
      } catch (error) {
        this.logger.warn('Bull 队列调度失败，降级为内存队列:', error.message);
        this.useMemoryQueue = true;
        this.scheduleInMemoryJob(job);
      }
    }
  }

  private scheduleInMemoryJob(job: Job) {
    try {
      const interval = cronParser.parseExpression(job.cronExpression, {
        tz: job.timezone,
      });
      
      const scheduleNextRun = () => {
        try {
          const nextRun = interval.next();
          const delay = nextRun.getTime() - Date.now();
          
          if (delay > 0) {
            const timeout = setTimeout(async () => {
              await this.executeJobWithRetry(job.id, job.payload, 0);
              scheduleNextRun();
            }, delay);
            
            this.inMemoryJobs.set(job.id, {
              id: `memory-${job.id}-${Date.now()}`,
              jobId: job.id,
              payload: job.payload,
              timeout,
              cronExpression: job.cronExpression,
              timezone: job.timezone,
            });
          }
        } catch (error) {
          this.logger.error('内存任务调度失败:', error);
        }
      };
      
      scheduleNextRun();
      this.logger.log(`📅 内存任务已调度: ${job.name}`);
    } catch (error) {
      this.logger.error('内存任务调度初始化失败:', error);
    }
  }

  private async removeScheduledJob(jobId: string) {
    const inMemoryJob = this.inMemoryJobs.get(jobId);
    if (inMemoryJob) {
      clearTimeout(inMemoryJob.timeout);
      this.inMemoryJobs.delete(jobId);
    }

    if (!this.useMemoryQueue) {
      try {
        const repeatableJobs = await this.jobQueue.getRepeatableJobs();
        for (const repeatableJob of repeatableJobs) {
          if (repeatableJob.id === jobId) {
            await this.jobQueue.removeRepeatableByKey(repeatableJob.key);
          }
        }
      } catch (error) {
        this.logger.warn('移除 Bull 定时任务失败:', error.message);
      }
    }
  }

  isUsingMemoryQueue(): boolean {
    return this.useMemoryQueue;
  }

  getInMemoryQueueStats() {
    return {
      scheduledJobs: this.inMemoryJobs.size,
    };
  }

  private async executeJobWithRetry(jobId: string, payload: any, attempt: number): Promise<any> {
    const jobLog = await this.createJobLog({
      jobId,
      startTime: new Date(),
      status: 'running',
      retryAttempt: attempt,
    });

    try {
      const result = await this.executeJobLogic(jobId, payload);
      await this.updateJobLog(jobLog.id, {
        endTime: new Date(),
        duration: Date.now() - jobLog.startTime.getTime(),
        status: 'success',
        output: JSON.stringify(result),
      });
      await this.updateJobLastExecutionResult(jobId, 'success', result.message || '执行成功');
      await this.updateJobNextRun(jobId);
      return result;
    } catch (error) {
      if (attempt < this.maxRetries - 1) {
        const delay = this.retryDelay * Math.pow(2, attempt);
        this.logger.warn(`任务 ${jobId} 执行失败，${delay}ms 后重试 (${attempt + 1}/${this.maxRetries})`);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.executeJobWithRetry(jobId, payload, attempt + 1);
      } else {
        await this.updateJobLog(jobLog.id, {
          endTime: new Date(),
          duration: Date.now() - jobLog.startTime.getTime(),
          status: 'failed',
          errorStack: error.stack || error.message,
        });
        await this.updateJobLastExecutionResult(jobId, 'failed', error.message || '执行失败');
        throw error;
      }
    }
  }

  async updateJobLastExecutionResult(jobId: string, status: 'success' | 'failed', message: string) {
    await this.jobRepository.update(jobId, {
      lastExecutionResult: {
        status,
        message,
        executedAt: new Date(),
      },
    });
  }

  private async executeJobLogic(jobId: string, payload: any) {
    this.logger.log(`执行任务 ${jobId}, payload:`, payload);
    
    const jobType = payload?.type || 'default';
    
    switch (jobType) {
      case 'backup':
        return await this.performBackup(payload);
      case 'report':
        return await this.generateReport(payload);
      default:
        return await this.performDefaultJob(payload);
    }
  }

  private async performBackup(payload: any) {
    const startTime = Date.now();
    this.logger.log('开始数据备份...');
    
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('数据备份超时'));
      }, this.jobTimeout);
      
      setTimeout(() => {
        clearTimeout(timeout);
        resolve(true);
      }, 2000);
    });
    
    const duration = Date.now() - startTime;
    return {
      type: 'backup',
      success: true,
      duration,
      message: `数据备份完成，耗时 ${duration}ms`,
      backupFile: `backup_${Date.now()}.tar.gz`,
      size: Math.floor(Math.random() * 1000000) + 100000,
    };
  }

  private async generateReport(payload: any) {
    const startTime = Date.now();
    this.logger.log('开始生成报表...');
    
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('报表生成超时'));
      }, this.jobTimeout);
      
      setTimeout(() => {
        clearTimeout(timeout);
        resolve(true);
      }, 3000);
    });
    
    const duration = Date.now() - startTime;
    return {
      type: 'report',
      success: true,
      duration,
      message: `报表生成完成，耗时 ${duration}ms`,
      reportType: payload?.reportType || 'daily',
      records: Math.floor(Math.random() * 10000) + 1000,
    };
  }

  private async performDefaultJob(payload: any) {
    const startTime = Date.now();
    this.logger.log('执行默认任务...');
    
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('任务执行超时'));
      }, this.jobTimeout);
      
      setTimeout(() => {
        clearTimeout(timeout);
        resolve(true);
      }, 1000);
    });
    
    const duration = Date.now() - startTime;
    return {
      type: 'default',
      success: true,
      duration,
      message: `任务执行完成，耗时 ${duration}ms`,
      payload,
    };
  }

  async updateJobNextRun(jobId: string) {
    const job = await this.getJobById(jobId);
    job.nextRunAt = this.getNextRunTime(job.cronExpression, job.timezone);
    job.lastRunAt = new Date();
    return this.jobRepository.save(job);
  }
}
