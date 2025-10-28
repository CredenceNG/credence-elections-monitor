import { Injectable } from '@nestjs/common';
@Injectable()
export class StorageService {
  async putObject(key: string, buffer: Buffer, contentType: string) {
    return { key };
  }
}
