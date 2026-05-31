import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateTables1715762220000 implements MigrationInterface {
  name = 'CreateTables1715762220000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'job',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'uuid()',
          },
          {
            name: 'name',
            type: 'varchar',
          },
          {
            name: 'description',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'cronExpression',
            type: 'varchar',
          },
          {
            name: 'payload',
            type: 'simple-json',
            isNullable: true,
          },
          {
            name: 'timezone',
            type: 'varchar',
            default: "'Asia/Shanghai'",
          },
          {
            name: 'isEnabled',
            type: 'boolean',
            default: true,
          },
          {
            name: 'nextRunAt',
            type: 'datetime',
            isNullable: true,
          },
          {
            name: 'lastExecutionResult',
            type: 'simple-json',
            isNullable: true,
          },
          {
            name: 'createdAt',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updatedAt',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    await queryRunner.createTable(
      new Table({
        name: 'job_log',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'uuid()',
          },
          {
            name: 'jobId',
            type: 'uuid',
          },
          {
            name: 'startTime',
            type: 'datetime',
          },
          {
            name: 'endTime',
            type: 'datetime',
            isNullable: true,
          },
          {
            name: 'duration',
            type: 'integer',
            isNullable: true,
          },
          {
            name: 'status',
            type: 'varchar',
          },
          {
            name: 'output',
            type: 'simple-json',
            isNullable: true,
          },
          {
            name: 'errorStack',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'retryAttempt',
            type: 'integer',
            default: 0,
          },
          {
            name: 'createdAt',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updatedAt',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'job_log',
      new TableIndex({
        name: 'IDX_JOB_LOG_JOB_ID',
        columnNames: ['jobId'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('job_log', 'IDX_JOB_LOG_JOB_ID');
    await queryRunner.dropTable('job_log');
    await queryRunner.dropTable('job');
  }
}
