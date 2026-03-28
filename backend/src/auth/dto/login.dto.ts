import { IsString, MinLength } from 'class-validator';

export class LoginDto {
  /** Può essere username oppure email */
  @IsString()
  identifier: string;

  @IsString()
  @MinLength(8)
  password: string;
}
