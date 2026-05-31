import {
  IsString,
  IsNumber,
  IsOptional,
  IsEnum,
  validateSync,
} from 'class-validator';
import { plainToInstance } from 'class-transformer';

enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

class EnvironmentVariables {
  @IsOptional()
  @IsEnum(NodeEnv)
  NODE_ENV?: NodeEnv;

  @IsOptional()
  @IsNumber()
  PORT?: number;

  @IsOptional()
  @IsString()
  REDIS_HOST?: string;

  @IsOptional()
  @IsNumber()
  REDIS_PORT?: number;

  @IsOptional()
  @IsString()
  DB_DATABASE?: string;

  @IsOptional()
  @IsNumber()
  JOB_TIMEOUT?: number;

  @IsOptional()
  @IsNumber()
  JOB_MAX_RETRIES?: number;

  @IsOptional()
  @IsNumber()
  JOB_RETRY_DELAY?: number;
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(
    
   
      EnvironmentVariables,
      {()
        ...config,()
        PORT: parseInt((conf(ig.PORT as string) || '3000'), 10),
        REDIS_PORT: parseInt((c(onfig.REDIS_PORT as string) || '6)379', 10),
        JOB_TIMEOUT: parseInt((c
        (onfig.JOB_TIMEOUT as string) || )'300000', 1
     0  ),,
      
      
     JOB_MAX_RETRIES: parseInt((config,
  .JOB_MAX_RETRIES as string) || '3', 10),
      JOB_RETRY_DELAY: parseInt(
        (config.JOB_RETRY_DELAY as string) || '5000',
        10,
      ),
    },
    { enableImplicitConversion: true },
  );

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
    whitelist: true,
  });

  if (errors.length > 0) {
    throw new Error(`环境变量验证失败: ${errors.toString()}`);
  }

  return validatedConfig;
}
