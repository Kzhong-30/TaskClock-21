import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { JobLog } from './job-log.entity';

@Entity()
export class Job {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @Column()
  cronExpression: string;

  @Column({ type: 'simple-json', nullable: true })
  payload: Record<string, any>;

  @Column({ default: 'Asia/Shanghai' })
  timezone: string;

  @Column({ default: true })
  isEnabled: boolean;

  @Column({ nullable: true })
  lastRunAt: Date;

  @Column({ nullable: true })
  nextRunAt: Date;

  @Column({ type: 'simple-json', nullable: true })
  lastExecutionResult: {
    status: 'success' | 'failed';
    message: string;
    executedAt: Date;
  };

  @Column({ default: 0 })
  retryCount: number;

  @OneToMany(() => JobLog, (jobLog) => jobLog.job)
  logs: JobLog[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
