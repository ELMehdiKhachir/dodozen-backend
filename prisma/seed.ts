import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

interface SleepEntry {
  startHour: number;
  startMin: number;
  durationMin: number;
  note?: string;
}

// Patterns de sommeil réalistes par âge
const SLEEP_PATTERNS: Record<string, SleepEntry[][]> = {
  'newborn': [
    // Jour 1: Nouveau-né (sommeil très fréquent)
    [
      { startHour: 1, startMin: 15, durationMin: 120, note: 'Après biberon' },
      { startHour: 4, startMin: 30, durationMin: 150 },
      { startHour: 7, startMin: 45, durationMin: 90 },
      { startHour: 10, startMin: 20, durationMin: 140 },
      { startHour: 13, startMin: 0, durationMin: 110 },
      { startHour: 15, startMin: 30, durationMin: 120 },
      { startHour: 18, startMin: 15, durationMin: 130 },
      { startHour: 21, startMin: 0, durationMin: 180 },
    ],
    [
      { startHour: 0, startMin: 30, durationMin: 160 },
      { startHour: 3, startMin: 0, durationMin: 140 },
      { startHour: 5, startMin: 45, durationMin: 150, note: 'Petites mains agitées' },
      { startHour: 8, startMin: 20, durationMin: 120 },
      { startHour: 11, startMin: 0, durationMin: 130 },
      { startHour: 13, startMin: 45, durationMin: 110 },
      { startHour: 16, startMin: 15, durationMin: 125 },
      { startHour: 19, startMin: 30, durationMin: 140 },
      { startHour: 22, startMin: 0, durationMin: 170 },
    ],
  ],
  'infant': [
    // Bébé 3-6 mois
    [
      { startHour: 6, startMin: 30, durationMin: 180, note: 'Sommeil matinal' },
      { startHour: 9, startMin: 45, durationMin: 90 },
      { startHour: 12, startMin: 30, durationMin: 120 },
      { startHour: 14, startMin: 45, durationMin: 100 },
      { startHour: 17, startMin: 0, durationMin: 60 },
      { startHour: 20, startMin: 30, durationMin: 240, note: 'Sommeil nocturne principal' },
    ],
    [
      { startHour: 6, startMin: 0, durationMin: 150 },
      { startHour: 8, startMin: 45, durationMin: 110 },
      { startHour: 11, startMin: 30, durationMin: 90 },
      { startHour: 13, startMin: 45, durationMin: 130 },
      { startHour: 16, startMin: 0, durationMin: 80 },
      { startHour: 19, startMin: 15, durationMin: 250, note: 'Bonne nuit!' },
    ],
  ],
  'toddler': [
    // Enfant 12+ mois
    [
      { startHour: 6, startMin: 30, durationMin: 180, note: 'Petit matin' },
      { startHour: 10, startMin: 0, durationMin: 90 },
      { startHour: 13, startMin: 30, durationMin: 120, note: 'Sieste après déjeuner' },
      { startHour: 20, startMin: 0, durationMin: 540, note: 'Nuit complète' },
    ],
    [
      { startHour: 7, startMin: 0, durationMin: 200 },
      { startHour: 10, startMin: 45, durationMin: 100 },
      { startHour: 14, startMin: 0, durationMin: 130 },
      { startHour: 20, startMin: 30, durationMin: 520 },
    ],
  ],
};

async function generateSleepEventsForDay(
  babyId: number,
  date: Date,
  pattern: SleepEntry[]
) {
  const events = [];

  for (const entry of pattern) {
    const startDate = new Date(date);
    startDate.setHours(entry.startHour, entry.startMin, 0, 0);

    const endDate = new Date(startDate.getTime() + entry.durationMin * 60000);

    // START_SLEEP
    events.push({
      type: 'START_SLEEP',
      timestamp: startDate,
      babyId,
      note: null,
    });

    // END_SLEEP
    events.push({
      type: 'END_SLEEP',
      timestamp: endDate,
      babyId,
      note: entry.note || null,
    });
  }

  return events;
}

async function main() {
  console.log('🧹 Nettoyage de la base de données...');
  await prisma.sleepEvent.deleteMany();
  await prisma.baby.deleteMany();
  await prisma.user.deleteMany();

  console.log('👤 Création des utilisateurs...');
  const user1 = await prisma.user.create({
    data: {
      email: 'test@dodozen.dev',
      password: await bcrypt.hash('password123', 10),
      fullName: 'Marie Dupont',
    },
  });

  const user2 = await prisma.user.create({
    data: {
      email: 'demo@dodozen.dev',
      password: await bcrypt.hash('demo1234', 10),
      fullName: 'Jean Martin',
    },
  });

  console.log('👶 Création des bébés...');
  const today = new Date();

  // Bébé 1: Nouveau-né (3 semaines)
  const baby1 = await prisma.baby.create({
    data: {
      name: 'Léa',
      birthDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 21),
      userId: user1.id,
    },
  });

  // Bébé 2: Nourrisson (4 mois)
  const baby2 = await prisma.baby.create({
    data: {
      name: 'Thomas',
      birthDate: new Date(today.getFullYear(), today.getMonth() - 4, today.getDate()),
      userId: user1.id,
    },
  });

  // Bébé 3: Toddler (18 mois)
  const baby3 = await prisma.baby.create({
    data: {
      name: 'Émilie',
      birthDate: new Date(today.getFullYear() - 1, today.getMonth() - 6, today.getDate()),
      userId: user2.id,
    },
  });

  console.log('😴 Génération des données de sommeil (30 jours)...');

  const allEvents: any[] = [];

  // Génération pour Léa (nouveau-né)
  for (let i = 29; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const pattern = SLEEP_PATTERNS.newborn[i % SLEEP_PATTERNS.newborn.length];
    const events = await generateSleepEventsForDay(baby1.id, date, pattern);
    allEvents.push(...events);
  }

  // Génération pour Thomas (nourrisson)
  for (let i = 29; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const pattern = SLEEP_PATTERNS.infant[i % SLEEP_PATTERNS.infant.length];
    const events = await generateSleepEventsForDay(baby2.id, date, pattern);
    allEvents.push(...events);
  }

  // Génération pour Émilie (toddler)
  for (let i = 29; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const pattern = SLEEP_PATTERNS.toddler[i % SLEEP_PATTERNS.toddler.length];
    const events = await generateSleepEventsForDay(baby3.id, date, pattern);
    allEvents.push(...events);
  }

  // Insertion en batch
  for (const event of allEvents) {
    await prisma.sleepEvent.create({ data: event });
  }

  console.log('✅ Seeding completed!');
  console.log(`✓ ${allEvents.length} événements de sommeil créés`);
  console.log(`✓ 3 bébés créés`);
  console.log(`✓ 2 utilisateurs créés`);
  console.log('\n📋 Comptes de test:');
  console.log('  1. test@dodozen.dev / password123 (Léa + Thomas)');
  console.log('  2. demo@dodozen.dev / demo1234 (Émilie)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
