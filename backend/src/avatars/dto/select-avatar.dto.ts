import { IsString, IsNotEmpty } from 'class-validator';

export class SelectAvatarDto {
  /** ID dell'avatar nel catalogo globale */
  @IsString()
  @IsNotEmpty()
  avatarId: string;
}
