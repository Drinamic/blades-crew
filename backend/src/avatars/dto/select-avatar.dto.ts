import { IsString, IsNotEmpty } from 'class-validator';

export class SelectAvatarDto {
  /** Nome file avatar nel bucket MinIO "avatars" (es. "dragoon.jpg") */
  @IsString()
  @IsNotEmpty()
  avatarName: string;
}
