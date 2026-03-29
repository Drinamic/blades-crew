import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  // Prefisso globale API
  app.setGlobalPrefix('api');

  // Validazione DTO globale
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,       // Rimuove campi non dichiarati nel DTO
      forbidNonWhitelisted: true,
      transform: true,       // Trasforma tipi automaticamente (es. string → number)
    }),
  );

  // CORS — da configurare più restrittivamente in produzione
  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? '*',
		credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  logger.log(`🚀 Backend Blades Crew in ascolto su http://localhost:${port}/api`);
}

bootstrap();
