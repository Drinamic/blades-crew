import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  avatarUrl?: string;

  /** Token FCM per notifiche push Firebase (aggiornato dal client) */
  @IsOptional()
  @IsString()
  fcmToken?: string;
}
