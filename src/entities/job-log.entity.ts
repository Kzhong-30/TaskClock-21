import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import { Job } from './job.entity';

@Entity()
export class JobLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Job, (job) => job.logs, { onDelete: 'CASCADE' })
  job: Job;

  @Column()
  jobId: string;

  @Column()
  startTime: Date;

  @Column({ nullable: true })
  endTime: Date;

  @Column({ nullable: true })
  duration: number;

  @Column({
    type: 'text',
    enum: ['pending', 'running', 'success', 'failed'],
    default: 'pending',
  })
  status: 'pending' | 'running' | 'success' | 'failed';

  @Column({ type: 'text', nullable: true })
  output: string;

  @Column({ type: 'text', nullable: true })
  errorStack: string;

  @Column({ default: 0 })
  retryAttempt: number;

  @CreateDateColumn()
  createdAt: Date;
}
