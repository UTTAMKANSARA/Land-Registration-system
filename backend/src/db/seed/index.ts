import { checkDatabaseConnection, closeDatabaseConnection, getDb, schema } from '../index.js';

async function seed(): Promise<void> {
  console.log('Checking database connection before seeding...');
  const connected = await checkDatabaseConnection();

  if (!connected) {
    throw new Error('Cannot seed database: DATABASE_URL is missing or database is unreachable.');
  }

  const db = getDb();

  // Sample Bihar districts (idempotent via unique district_code)
  const districtRows = [
    { name: 'Patna', state: 'Bihar', districtCode: 'BR-PTN' },
    { name: 'Gaya', state: 'Bihar', districtCode: 'BR-GYA' },
    { name: 'Muzaffarpur', state: 'Bihar', districtCode: 'BR-MZF' },
  ];

  await db
    .insert(schema.districts)
    .values(districtRows)
    .onConflictDoNothing({ target: schema.districts.districtCode });

  const allDistricts = await db.select().from(schema.districts);
  const districtMap = new Map(allDistricts.map((d) => [d.districtCode, d.id]));

  const patnaId = districtMap.get('BR-PTN');
  const gayaId = districtMap.get('BR-GYA');
  const muzaffarpurId = districtMap.get('BR-MZF');

  if (!patnaId || !gayaId || !muzaffarpurId) {
    throw new Error('Expected seeded districts could not be resolved.');
  }

  // Sample tehsils
  const tehsilRows = [
    { districtId: patnaId, name: 'Patna Sadar', tehsilCode: 'BR-PTN-SDR' },
    { districtId: patnaId, name: 'Danapur', tehsilCode: 'BR-PTN-DNP' },
    { districtId: gayaId, name: 'Gaya Town', tehsilCode: 'BR-GYA-TWN' },
    { districtId: muzaffarpurId, name: 'Musahri', tehsilCode: 'BR-MZF-MSH' },
  ];

  await db
    .insert(schema.tehsils)
    .values(tehsilRows)
    .onConflictDoNothing({ target: schema.tehsils.tehsilCode });

  const allTehsils = await db.select().from(schema.tehsils);
  const tehsilMap = new Map(allTehsils.map((t) => [t.tehsilCode, t.id]));

  const patnaSadarId = tehsilMap.get('BR-PTN-SDR');
  const danapurId = tehsilMap.get('BR-PTN-DNP');
  const gayaTownId = tehsilMap.get('BR-GYA-TWN');
  const musahriId = tehsilMap.get('BR-MZF-MSH');

  if (patnaSadarId && danapurId && gayaTownId && musahriId) {
    const villageRows = [
      { tehsilId: patnaSadarId, name: 'Kankarbagh', villageCode: 'BR-PTN-SDR-001' },
      { tehsilId: patnaSadarId, name: 'Boring Road', villageCode: 'BR-PTN-SDR-002' },
      { tehsilId: danapurId, name: 'Saguna More', villageCode: 'BR-PTN-DNP-001' },
      { tehsilId: gayaTownId, name: 'Bodh Gaya', villageCode: 'BR-GYA-TWN-001' },
      { tehsilId: musahriId, name: 'Mithanpura', villageCode: 'BR-MZF-MSH-001' },
    ];

    await db
      .insert(schema.villages)
      .values(villageRows)
      .onConflictDoNothing({ target: schema.villages.villageCode });
  }

  // Sample SRO offices
  const officeRows = [
    {
      officeCode: 'SRO-PTN-01',
      officeName: 'Sub-Registrar Office Patna Sadar',
      districtId: patnaId,
      address: 'Collectorate Campus, Patna, Bihar 800001',
      contactNumber: '0612-2219001',
      status: 'ACTIVE' as const,
    },
    {
      officeCode: 'SRO-GYA-01',
      officeName: 'Sub-Registrar Office Gaya',
      districtId: gayaId,
      address: 'District Registration Compound, Gaya, Bihar 823001',
      contactNumber: '0631-2222001',
      status: 'ACTIVE' as const,
    },
    {
      officeCode: 'SRO-MZF-01',
      officeName: 'Sub-Registrar Office Muzaffarpur',
      districtId: muzaffarpurId,
      address: 'Company Bagh Road, Muzaffarpur, Bihar 842001',
      contactNumber: '0621-2211001',
      status: 'ACTIVE' as const,
    },
  ];

  await db
    .insert(schema.sroOffices)
    .values(officeRows)
    .onConflictDoNothing({ target: schema.sroOffices.officeCode });

  console.log('Seed completed successfully (districts, tehsils, villages, SRO offices).');
  console.log('Note: No citizen data, Aadhaar records, or hardcoded admin accounts were created.');
}

seed()
  .catch((error: unknown) => {
    console.error('Seed failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabaseConnection();
  });
