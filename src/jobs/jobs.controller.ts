import { Controller, Get, Post, Delete, Body, Param, Query } from '@nestjs/common';
import { JobsService } from './jobs.service';

@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  createJob(
    @Body()
    createJobDto: {
      name: string;
      description?: string;
      cronExpression: string;
      payload?: Record<string, any>;
      timezone?: string;
      isEnabled?: boolean;
    },
  ) {
    return this.jobsService.createJob(createJobDto);
  }

  @Get()
  getJobs() {
    return this.jobsService.getJobs();
  }

  @Post(':id/toggle')
  toggleJob(@Param('id') id: string) {
    return this.jobsService.toggleJob(id);
  }

  @Post(':id/trigger')
  triggerJob(@Param('id') id: string) {
    return this.jobsService.triggerJob(id);
  }

  @Delete(':id')
  deleteJob(@Param('id') id: string) {
    return this.jobsService.deleteJob(id);
  }

  @Get(':id/logs')
  getJobLogs(
    @Param('id') jobId: string,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
  ) {
    return this.jobsService.getJobLogs(jobId, parseInt(page), parseInt(limit));
  }
}
