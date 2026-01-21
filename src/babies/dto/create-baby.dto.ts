import { IsString, IsDateString } from 'class-validator';

export class CreateBabyDto {
  @IsString()
  name: string;

  @IsDateString()
  birthDate: string;
}
