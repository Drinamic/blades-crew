/**
 * Factory per il mock di PrismaService.
 *
 * Crea un oggetto che simula l'interfaccia Prisma con funzioni jest.fn()
 * per ogni metodo dei modelli usati nel progetto.
 *
 * Utilizzo nei test:
 *   const prismaMock = createPrismaMock();
 *   prismaMock.user.findUnique.mockResolvedValue(userFixture);
 */

type MockMethod = jest.Mock;

type MockModel<T extends string> = {
  [K in T]: MockMethod;
};

function mockModel<T extends string>(...methods: T[]): MockModel<T> {
  return methods.reduce(
    (acc, m) => ({ ...acc, [m]: jest.fn() }),
    {} as MockModel<T>,
  );
}

/** Mock completo di PrismaService per i test unitari */
export function createPrismaMock() {
  return {
    user: mockModel(
      'findUnique', 'findMany', 'findFirst', 'create', 'update', 'delete', 'count',
    ),
    bladeCatalog: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'delete',
    ),
    racketCatalog: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'delete',
    ),
    bitCatalog: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'delete',
    ),
    blade: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'delete', 'count',
    ),
    racket: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'delete',
    ),
    bit: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'delete',
    ),
    combo: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'delete', 'groupBy',
    ),
    tournament: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'delete',
    ),
    tournamentRegistration: mockModel(
      'findUnique', 'findMany', 'create', 'delete',
    ),
    tournamentStanding: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'createMany', 'findFirst',
    ),
    match: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'createMany', 'count',
      'aggregate', 'groupBy',
    ),
    round: mockModel(
      'findUnique', 'findMany', 'create', 'count', 'groupBy',
    ),
    avatar: mockModel(
      'findUnique', 'findMany', 'findFirst', 'create', 'update',
    ),
    avatarCatalog: mockModel(
      'findUnique', 'findMany', 'create', 'createMany', 'upsert', 'update', 'updateMany',
    ),
    mission: mockModel(
      'findUnique', 'findMany', 'create', 'update',
    ),
    userMission: mockModel(
      'findUnique', 'findMany', 'create', 'update', 'createMany', 'delete', 'deleteMany',
    ),
    // Transazione: esegue la callback con il tx mock e restituisce il risultato
    $transaction: jest.fn((cb) => cb({
      user: mockModel('findUnique', 'update', 'create'),
      blade: mockModel('update'),
      racket: mockModel('update'),
      bit: mockModel('update'),
      combo: mockModel('update', 'findMany'),
      round: mockModel('create', 'findMany'),
      match: mockModel('update'),
      tournament: mockModel('update'),
      tournamentStanding: mockModel('update', 'findMany', 'findFirst'),
    })),
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };
}

export type PrismaMock = ReturnType<typeof createPrismaMock>;
