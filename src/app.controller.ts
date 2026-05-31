import { Controller, Get, Param, Query, Render } from '@nestjs/common';
import { AppService } from './app.service';
import { JobsService } from './jobs/jobs.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly jobsService: JobsService,
  ) {}

  @Get()
  @Render('index')
  async getJobs() {
    const jobs = await this.jobsService.getJobs();
    return { jobs };
  }

  @Get('jobs/:id/logs')
  @Render('logs')
  async getJobLogs(
    @Param('id') jobId: string,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
  ) {
    const job = await this.jobsService.getJobById(jobId);
    const logs = await this.jobsService.getJobLogs(
      jobId,
      parseInt(page),
      parseInt(limit),
    );
    return { job, ...logs };
  }
}
