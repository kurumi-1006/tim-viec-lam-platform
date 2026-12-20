import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { createS3Client } from '../../../infrastructure/storage/s3-client';

@Injectable()
class ObjectStorageService implements OnModuleInit, OnModuleDestroy {
  private readonly s3: S3Client;
  private readonly bucket: string;
  constructor(private config: ConfigService) {
    this.bucket = this.config.get<string>('S3_BUCKET', 'timvieclam-files');
    this.s3 = createS3Client(this.config);
  }

  async onModuleInit() {
    await this.ensureBucket();
  }

  onModuleDestroy() {
    this.s3.destroy();
  }

  private async ensureBucket() {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
      } catch {
        // Another API replica may have created the bucket at the same time.
        await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
      }
    }
  }

  async put(key: string, buffer: Buffer, contentType: string) {
    await this.ensureBucket();
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );
  }

  async delete(key: string) {
    await this.s3.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async get(key: string) {
    const result = await this.s3.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    if (!result.Body) throw new Error('Stored object has no response body.');
    return {
      buffer: Buffer.from(await result.Body.transformToByteArray()),
      contentType: result.ContentType ?? 'application/octet-stream',
    };
  }
}

export { ObjectStorageService };
