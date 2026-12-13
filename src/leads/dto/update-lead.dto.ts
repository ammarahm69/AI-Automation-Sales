import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsString, MaxLength, ValidateIf } from 'class-validator';
import { LeadStatus } from '../../generated/prisma/enums.js';

const trimString = Transform(({ value }) =>
  typeof value === 'string' ? value.trim() : value,
);

export class UpdateLeadDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(200)
  @trimString
  name?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEmail()
  @MaxLength(320)
  @trimString
  email?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(40)
  @trimString
  phone?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  @trimString
  requirements?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  @trimString
  internalNotes?: string;
}
