import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { JobsModule } from './jobs/jobs.module';
import { Job } from './entities/job.entity';
import { JobLog } from './entities/job-log.entity';
import { HealthController } from './health/health.controller';
import configuration from './config/configuration';
import { validate } from './config/env.validation';
import * as path from 'path';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const isProduction = configService.get('NODE_ENV') === 'production';
        return {
          type: 'sqljs',
          autoSave: true,
          location: path.resolve(
            configService.get('DB_DATABASE', './data/database.sqlite'),
          ),
          entities: [Job, JobLog],
          synchronize: !isProduction,
          migrationsRun: isProduction,
          migrations: ['dist/migrations/*.js'],
          logging: false,
        };
      },
    }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        redis: {
          host: configService.get('REDIS_HOST', 'localhost'),
          port: configService.get('REDIS_PORT', 6379),
          connectTimeout: 5000,
          enableReadyCheck: false,
          maxRetriesPerRequest: 1,
        },
      }),
    }),
    JobsModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
