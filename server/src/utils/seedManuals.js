const LabManual = require('../models/LabManual');

const SEMESTER_ORDER = [
  '1st Sem',
  '2nd Sem',
  '3rd Sem',
  '4th Sem',
  '5th Sem',
  '6th Sem',
  '7th Sem',
  'All Semesters',
];

const DEFAULT_LAB_MANUALS = [
  // 1st & 2nd Sem
  {
    title: 'Engineering Physics Lab Manual',
    subjectCode: 'BAS-151',
    semester: '1st Sem',
    price: 90,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Programming for Problem Solving (C) Lab Manual',
    subjectCode: 'BCS-151',
    semester: '1st Sem',
    price: 100,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Engineering Chemistry Lab Manual',
    subjectCode: 'BAS-252',
    semester: '2nd Sem',
    price: 90,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Basic Electrical Engineering Lab Manual',
    subjectCode: 'BEE-251',
    semester: '2nd Sem',
    price: 100,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Engineering Graphics & CAD Record Sheets',
    subjectCode: 'BCE-251',
    semester: '2nd Sem',
    price: 80,
    stock: 30,
    isAvailable: true,
  },

  // 3rd Sem
  {
    title: 'Data Structures (DSA) Lab Manual',
    subjectCode: 'BCS-351',
    semester: '3rd Sem',
    price: 120,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Computer Organization & Architecture (COA) Lab Manual',
    subjectCode: 'BCS-352',
    semester: '3rd Sem',
    price: 110,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Web Designing & Full Stack Workshop Manual',
    subjectCode: 'BCS-353',
    semester: '3rd Sem',
    price: 120,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Python Programming Lab Manual',
    subjectCode: 'BCC-302',
    semester: '3rd Sem',
    price: 100,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Mini Project / Internship Assessment File',
    subjectCode: 'BCC-351',
    semester: '3rd Sem',
    price: 80,
    stock: 30,
    isAvailable: true,
  },

  // 4th Sem
  {
    title: 'Operating Systems (OS) Lab Manual',
    subjectCode: 'BCS-451',
    semester: '4th Sem',
    price: 120,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Database Management Systems (DBMS) Lab Manual',
    subjectCode: 'BCS-452',
    semester: '4th Sem',
    price: 120,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Object Oriented Programming (Java) Lab Manual',
    subjectCode: 'BCS-453',
    semester: '4th Sem',
    price: 110,
    stock: 30,
    isAvailable: true,
  },

  // 5th & 6th Sem
  {
    title: 'Design & Analysis of Algorithms (DAA) Lab Manual',
    subjectCode: 'BCS-551',
    semester: '5th Sem',
    price: 120,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Compiler Design Lab Manual',
    subjectCode: 'BCS-552',
    semester: '5th Sem',
    price: 110,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Computer Networks (CN) Lab Manual',
    subjectCode: 'BCS-651',
    semester: '6th Sem',
    price: 120,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Software Engineering Lab File',
    subjectCode: 'BCS-652',
    semester: '6th Sem',
    price: 100,
    stock: 30,
    isAvailable: true,
  },

  // 7th Sem & All-Semester Essentials
  {
    title: 'Artificial Intelligence / ML Lab Manual',
    subjectCode: 'BCS-751',
    semester: '7th Sem',
    price: 130,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'Hardbound Practical Record File (All Labs)',
    subjectCode: 'GEN-101',
    semester: 'All Semesters',
    price: 80,
    stock: 30,
    isAvailable: true,
  },
  {
    title: 'A4 Practical Loose Sheets Pack (40 Sheets)',
    subjectCode: 'GEN-102',
    semester: 'All Semesters',
    price: 60,
    stock: 30,
    isAvailable: true,
  },
];

function sortSemesters(semesters = []) {
  const unique = Array.from(
    new Set(semesters.map((s) => String(s || '').trim()).filter(Boolean))
  );
  return unique.sort((a, b) => {
    const idxA = SEMESTER_ORDER.indexOf(a);
    const idxB = SEMESTER_ORDER.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });
}

function getSemesterRank(semester) {
  const idx = SEMESTER_ORDER.indexOf(String(semester || '').trim());
  return idx === -1 ? SEMESTER_ORDER.length + 1 : idx;
}

function sortManuals(manuals = []) {
  return [...manuals].sort((a, b) => {
    const rankDiff = getSemesterRank(a.semester) - getSemesterRank(b.semester);
    if (rankDiff !== 0) return rankDiff;
    const semCmp = String(a.semester || '').localeCompare(String(b.semester || ''));
    if (semCmp !== 0) return semCmp;
    return String(a.subjectCode || '').localeCompare(String(b.subjectCode || ''));
  });
}

let inFlightSeed = null;

/**
 * Safe, idempotent, self-healing catalog seeder.
 * - If collection is empty -> inserts the full 20-item multi-semester catalog.
 * - If old catalog exists without multi-semester variety (< 5 distinct semesters
 *   or missing any of the 20 default subject codes) -> cleanly upserts/updates the
 *   default catalog records so every semester (1st–7th Sem + All Semesters) is present
 *   with varied ₹60–₹130 pricing, while preserving any custom shopkeeper-added items.
 */
async function ensureMultiSemesterCatalog() {
  if (inFlightSeed) {
    return inFlightSeed;
  }

  inFlightSeed = (async () => {
    const count = await LabManual.countDocuments();

    if (count === 0) {
      await LabManual.insertMany(DEFAULT_LAB_MANUALS);
      console.log(`Seeded ${DEFAULT_LAB_MANUALS.length} multi-semester lab manuals (1st–7th Sem & Essentials).`);
      return { action: 'seeded', count: DEFAULT_LAB_MANUALS.length };
    }

    const existing = await LabManual.find({})
      .select('subjectCode semester price title')
      .lean();

    const existingSemesters = new Set(
      existing.map((m) => String(m.semester || '').trim()).filter(Boolean)
    );
    const existingCodes = new Set(
      existing.map((m) => String(m.subjectCode || '').trim().toUpperCase())
    );

    const hasFullSemesterVariety = SEMESTER_ORDER.every((sem) =>
      existingSemesters.has(sem)
    );
    const missingDefaultCodes = DEFAULT_LAB_MANUALS.some(
      (item) => !existingCodes.has(item.subjectCode)
    );

    if (!hasFullSemesterVariety || missingDefaultCodes) {
      const ops = DEFAULT_LAB_MANUALS.map((item) => ({
        updateOne: {
          filter: { subjectCode: item.subjectCode },
          update: {
            $set: {
              title: item.title,
              semester: item.semester,
              price: item.price,
              isAvailable: item.isAvailable,
            },
            $setOnInsert: {
              subjectCode: item.subjectCode,
              stock: item.stock,
            },
          },
          upsert: true,
        },
      }));

      await LabManual.bulkWrite(ops, { ordered: false });
      console.log(
        `Upgraded lab manuals catalog to ${DEFAULT_LAB_MANUALS.length} multi-semester items (1st–7th Sem & All Semesters).`
      );
      return { action: 'upgraded', count: DEFAULT_LAB_MANUALS.length };
    }

    return { action: 'unchanged', count };
  })();

  try {
    return await inFlightSeed;
  } finally {
    inFlightSeed = null;
  }
}

async function seedLabManuals() {
  return ensureMultiSemesterCatalog();
}

module.exports = seedLabManuals;
module.exports.ensureMultiSemesterCatalog = ensureMultiSemesterCatalog;
module.exports.DEFAULT_LAB_MANUALS = DEFAULT_LAB_MANUALS;
module.exports.SEMESTER_ORDER = SEMESTER_ORDER;
module.exports.sortSemesters = sortSemesters;
module.exports.sortManuals = sortManuals;
