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

  // CORS — origin:true riflette l'Origin della richiesta (necessario con credentials:true)
  // Impostare CORS_ORIGIN=https://miodominio.it per restringere in produzione
  app.enableCors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  logger.log(`🚀 Backend Blades Crew in ascolto su http://localhost:${port}/api`);
}

bootstrap();
