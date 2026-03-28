import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AppModule } from '../../../src/app.module';
import { GatewayService } from '../../../src/gateway/gateway.service';
import { StorageService } from '../../../src/storage/storage.service';
import { MockGatewayService } from '../mocks/gateway.mock';
import { MockStorageService } from '../mocks/storage.mock';

/**
 * Creates and initialises a NestJS test application.
 *
 * GatewayService and StorageService are replaced by lightweight mocks so
 * integration tests do not require a running Socket.IO server or MinIO.
 *
 * DATABASE_URL must point to the test database (set by .env.test / global-setup).
 */
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(GatewayService)
    .useClass(MockGatewayService)
    .overrideProvider(StorageService)
    .useClass(MockStorageService)
    .compile();

  const app = moduleRef.createNestApplication();

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.init();
  return app;
}
