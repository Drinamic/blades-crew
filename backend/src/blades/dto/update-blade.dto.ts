import { PartialType } from '@nestjs/mapped-types';
import { CreateBladeDto } from './create-blade.dto';

/** Tutti i campi di CreateBladeDto sono opzionali nell'update. */
export class UpdateBladeDto extends PartialType(CreateBladeDto) {}
