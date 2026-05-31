import { Processor, Process, OnQueueActive, OnQueueCompleted, OnQueueFailed } from '@nestjs/bull';
import { Job } from 'bull';
import { Logger } from '@nestjs/common';
import { JobsService } from './jobs.service';

@Processor('jobs')
export class JobsProcessor {
  private readonly logger = new Logger(JobsProcessor.name);

  constructor(private readonly jobsService: JobsService) {}

  @Process()
  async handleJob(job: Job<{ jobId: string; payload: any }>) {
    const { jobId, payload } = job.data;
    const jobLog = await this.jobsService.createJobLog({
      jobId,
      startTime: new Date(),
      status: 'running',
      retryAttempt: job.attemptsMade,
    });

    try {
      const result = await this.executeJobLogic(jobId, payload);
      await this.jobsService.updateJobLog(jobLog.id, {
        endTime: new Date(),
        duration: Date.now() - jobLog.startTime.getTime(),
        status: 'success',
        output: JSON.stringify(result),
      });
      await this.jobsService.updateJobLastExecutionResult(jobId, 'success', result.message || '执行成功');
      await this.jobsService.updateJobNextRun(jobId);
      return result;
    } catch (error) {
      await this.jobsService.updateJobLog(jobLog.id, {
        endTime: new Date(),
        duration: Date.now() - jobLog.startTime.getTime(),
        status: 'failed',
        errorStack: error.stack || error.message,
      });
      await this.jobsService.updateJobLastExecutionResult(jobId, 'failed', error.message || '执行失败');
      throw error;
    }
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
    
    await new Promise((resolve) => setTimeout(resolve, 2000));
    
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
    
    await new Promise((resolve) => setTimeout(resolve, 3000));
    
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
    
    await new Promise((resolve) => setTimeout(resolve, 1000));
    
    const duration = Date.now() - startTime;
    return {
      type: 'default',
      success: true,
      duration,
      message: `任务执行完成，耗时 ${duration}ms`,
      payload,
    };
  }

  @OnQueueActive()
  onActive(job: Job) {
    this.logger.log(`任务开始执行: ${job.id}`);
  }

  @OnQueueCompleted()
  onCompleted(job: Job, result: any) {
    this.logger.log(`任务执行完成: ${job.id}`, result);
  }

  @OnQueueFailed()
  onFailed(job: Job, error: Error) {
    this.logger.error(`任务执行失败: ${job.id}`, error.message);
  }
}
