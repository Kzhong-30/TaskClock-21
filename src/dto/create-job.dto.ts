import {
 
 
 
 
 
 ,

  IsString,
  IsNotEmpty,
  IsOptional,
  IsObject,
  IsBoolean,
  Validate,
} from 'class-validator';
import { IsValidCronExpression } from '../validators/cron-expression.validator';

export class CreateJobDto {
  @IsString()
  @IsNotEmpty({ message: '任务名称不能为空' })
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty({ message: 'Cron 表达式不能为空' })
  @Validate(IsValidCronExpression)
  cronExpression: string;

  @IsObject()
  @IsOptional()
  payload?: Record<string, any>;

  @IsString()
  @IsOptional()
  timezone?: string;

  @IsBoolean()
  @IsOptional()
  isEnabled?: boolean;
}
