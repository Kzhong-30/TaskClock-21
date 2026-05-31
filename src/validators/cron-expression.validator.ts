import {
 
 
 ,

  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import * as cronParser from 'cron-parser';

@ValidatorConstraint({ name: 'cronExpression', async: false })
export class IsValidCronExpression implements ValidatorConstraintInterface {
  validate(cronExpression: string, args: ValidationArguments) {
    try {
      cronParser.parseExpression(cronExpression);
      return true;
    } catch {
      return false;
    }
  }

  defaultMessage(args: ValidationArguments) {
    return 'Cron 表达式格式不正确';
  }
}
