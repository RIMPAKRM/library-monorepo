import 'dotenv/config';
import { sequelize } from '@/config/database';
import { User, UserRole } from '@/modules/users/user.model';
import { Book } from '@/modules/books/book.model';
import { BookCopy, BookCopyStatus } from '@/modules/copies/copy.model';
import { Loan, LoanStatus } from '@/modules/loans/loan.model';
import { LoanAuditEntry } from '@/modules/loans/loanAudit.model';
import { QueueEntry, QueueStatus } from '@/modules/queue/queue.model';
import { RefreshToken } from '@/modules/auth/refreshToken.model';
import bcrypt from 'bcryptjs';

const DAY = 24 * 60 * 60 * 1000;

interface IBookSeed {
  title: string;
  author: string;
  isbn: string;
  description: string;
  copies: number;
}

const BOOKS: IBookSeed[] = [
  { title: 'Война и мир', author: 'Лев Толстой', isbn: '978-5-17-090839-4', description: 'Эпопея о русской жизни в эпоху наполеоновских войн.', copies: 3 },
  { title: 'Преступление и наказание', author: 'Федор Достоевский', isbn: '978-5-17-090840-0', description: 'Роман о человеке, который пошел на преступление ради идеи.', copies: 3 },
  { title: 'Мастер и Маргарита', author: 'Михаил Булгаков', isbn: '978-5-17-090841-7', description: 'Мистический роман о приходе дьявола в Москву.', copies: 2 },
  { title: 'Анна Каренина', author: 'Лев Толстой', isbn: '978-5-17-090842-4', description: 'Трагическая история любви замужней женщины.', copies: 2 },
  { title: 'Братья Карамазовы', author: 'Федор Достоевский', isbn: '978-5-17-090843-1', description: 'Философский роман об отцеубийстве и вере.', copies: 2 },
  { title: 'Евгений Онегин', author: 'Александр Пушкин', isbn: '978-5-17-090844-8', description: 'Роман в стихах о жизни светского общества.', copies: 3 },
  { title: 'Отцы и дети', author: 'Иван Тургенев', isbn: '978-5-17-090845-5', description: 'Конфликт поколений и нигилизм Базарова.', copies: 2 },
  { title: 'Герой нашего времени', author: 'Михаил Лермонтов', isbn: '978-5-17-090846-2', description: 'Психологический роман о Печорине.', copies: 2 },
  { title: 'Мертвые души', author: 'Николай Гоголь', isbn: '978-5-17-090847-9', description: 'Поэма о похождениях Чичикова.', copies: 2 },
  { title: 'Идиот', author: 'Федор Достоевский', isbn: '978-5-17-090848-6', description: 'История князя Мышкина — «положительно прекрасного человека».', copies: 1 },
  { title: 'Обломов', author: 'Иван Гончаров', isbn: '978-5-17-090849-3', description: 'Роман о лени и апатии русского барина.', copies: 2 },
  { title: 'Тихий Дон', author: 'Михаил Шолохов', isbn: '978-5-17-090850-9', description: 'Эпопея о донском казачестве в годы войны и революции.', copies: 2 },
  { title: 'Доктор Живаго', author: 'Борис Пастернак', isbn: '978-5-17-090851-6', description: 'Судьба русской интеллигенции в революцию.', copies: 2 },
  { title: 'Собачье сердце', author: 'Михаил Булгаков', isbn: '978-5-17-090852-3', description: 'Сатира на советскую действительность.', copies: 2 },
  { title: 'Мы', author: 'Евгений Замятин', isbn: '978-5-17-090853-0', description: 'Антиутопия о Едином Государстве.', copies: 2 },
  { title: '1984', author: 'Джордж Оруэлл', isbn: '978-5-17-090854-7', description: 'Роман-антиутопия о тоталитарном обществе.', copies: 3 },
  { title: 'Сто лет одиночества', author: 'Габриэль Гарсиа Маркес', isbn: '978-5-17-090855-4', description: 'Сага о семье Буэндиа в Макондо.', copies: 2 },
  { title: 'Улисс', author: 'Джеймс Джойс', isbn: '978-5-17-090856-1', description: 'Один день из жизни Леопольда Блума.', copies: 1 },
  { title: 'Властелин колец', author: 'Дж. Р. Р. Толкин', isbn: '978-5-17-090857-8', description: 'Эпическое фэнтези о Кольце Всевластия.', copies: 3 },
  { title: 'Гордость и предубеждение', author: 'Джейн Остин', isbn: '978-5-17-090858-5', description: 'История Элизабет Беннет и мистера Дарси.', copies: 2 },
  { title: 'Маленький принц', author: 'Антуан де Сент-Экзюпери', isbn: '978-5-17-090859-2', description: 'Философская сказка о любви и ответственности.', copies: 2 },
  { title: 'Автостопом по галактике', author: 'Дуглас Адамс', isbn: '978-5-17-090860-8', description: 'Космическая комедия об Артуре Денте.', copies: 2 },
];

/** Build a loan audit row matching the journal contract. */
function auditRow(loanId: string, changedById: string, oldStatus: LoanStatus | null, newStatus: LoanStatus, at: Date) {
  return { loanId, changedById, oldStatus, newStatus, createdAt: at };
}

/** Run database seeds */
export async function seedDatabase(): Promise<void> {
  try {
    // --- Users: one per role + extra readers for realistic loans ---
    const admin = await User.create({
      email: 'admin@library.com',
      passwordHash: await bcrypt.hash('admin123', 12),
      firstName: 'Администратор',
      lastName: 'Системы',
      role: UserRole.MODERATOR,
    });

    const librarian = await User.create({
      email: 'librarian@library.com',
      passwordHash: await bcrypt.hash('librarian123', 12),
      firstName: 'Иван',
      lastName: 'Библиотекарь',
      role: UserRole.LIBRARIAN,
    });

    const reader = await User.create({
      email: 'reader@library.com',
      passwordHash: await bcrypt.hash('reader123', 12),
      firstName: 'Петр',
      lastName: 'Читатель',
      role: UserRole.READER,
    });

    const extraReaders = await Promise.all(
      [
        { email: 'anna@library.com', firstName: 'Анна', lastName: 'Смирнова' },
        { email: 'boris@library.com', firstName: 'Борис', lastName: 'Волков' },
        { email: 'vera@library.com', firstName: 'Вера', lastName: 'Кузнецова' },
      ].map(async (u) =>
        User.create({
          ...u,
          passwordHash: await bcrypt.hash('reader123', 12),
          role: UserRole.READER,
        }),
      ),
    );

    const readers = [reader, ...extraReaders];
    console.log(`✅ Users created (${readers.length + 2})`);

    // --- Books + copies ---
    const books: Book[] = [];
    const copies: BookCopy[] = [];
    let inventorySeq = 1;

    for (const seed of BOOKS) {
      const book = await Book.create({
        title: seed.title,
        author: seed.author,
        isbn: seed.isbn,
        description: seed.description,
        coverUrl: `https://via.placeholder.com/150x200?c=${encodeURIComponent(seed.title)}`,
        copiesCount: seed.copies,
        availableCopiesCount: seed.copies,
      });
      books.push(book);

      for (let i = 0; i < seed.copies; i++) {
        copies.push(
          await BookCopy.create({
            bookId: book.id,
            inventoryNumber: `INV-${String(inventorySeq++).padStart(3, '0')}`,
            status: BookCopyStatus.AVAILABLE,
          }),
        );
      }
    }

    console.log(`✅ Books created (${books.length}), copies (${copies.length})`);

    // --- Loans: 30+ records with mixed statuses ---
    const now = Date.now();
    const auditRows: Array<ReturnType<typeof auditRow>> = [];
    let loanCount = 0;

    const makeLoan = async (
      borrower: User,
      copy: BookCopy,
      status: LoanStatus,
      daysAgoLoaned: number,
      opts: { dueInDays?: number; returnedDaysAgo?: number } = {},
    ): Promise<Loan> => {
      const loanedAt = new Date(now - daysAgoLoaned * DAY);
      const dueDate = new Date(loanedAt.getTime() + (opts.dueInDays ?? 14) * DAY);
      const returnedAt = opts.returnedDaysAgo !== undefined ? new Date(now - opts.returnedDaysAgo * DAY) : undefined;

      const loan = await Loan.create({
        userId: borrower.id,
        copyId: copy.id,
        loanedAt,
        dueDate,
        returnedAt,
        status,
      });
      loanCount++;

      // Journal rows written by the librarian who issued/closed the loan.
      auditRows.push(auditRow(loan.id, librarian.id, null, LoanStatus.ACTIVE, loanedAt));
      if (status !== LoanStatus.ACTIVE) {
        auditRows.push(auditRow(loan.id, librarian.id, LoanStatus.ACTIVE, status, returnedAt ?? new Date()));
      }
      return loan;
    };

    // Active loans — mark copies BORROWED.
    const activePlan = [
      { borrower: readers[0], copy: copies[0], daysAgo: 3 },
      { borrower: readers[1], copy: copies[3], daysAgo: 5 },
      { borrower: readers[2], copy: copies[6], daysAgo: 7 },
      { borrower: readers[3], copy: copies[10], daysAgo: 2 },
      { borrower: readers[0], copy: copies[13], daysAgo: 6 },
      { borrower: readers[1], copy: copies[18], daysAgo: 9 },
      { borrower: readers[2], copy: copies[22], daysAgo: 1 },
      { borrower: readers[3], copy: copies[27], daysAgo: 4 },
      // Overdue: due date already in the past
      { borrower: readers[0], copy: copies[30], daysAgo: 30, dueInDays: 14 },
      { borrower: readers[1], copy: copies[33], daysAgo: 25, dueInDays: 14 },
    ];

    for (const p of activePlan) {
      await makeLoan(p.borrower, p.copy, LoanStatus.ACTIVE, p.daysAgo, { dueInDays: p.dueInDays });
      p.copy.status = BookCopyStatus.BORROWED;
      await p.copy.save();
    }

    // Returned loans — copies stay AVAILABLE.
    const returnedPlan: Array<{ borrower: User; copy: BookCopy; loanedAgo: number; returnedAgo: number }> = [
      { borrower: readers[0], copy: copies[1], loanedAgo: 40, returnedAgo: 30 },
      { borrower: readers[1], copy: copies[4], loanedAgo: 38, returnedAgo: 28 },
      { borrower: readers[2], copy: copies[7], loanedAgo: 36, returnedAgo: 26 },
      { borrower: readers[3], copy: copies[11], loanedAgo: 34, returnedAgo: 24 },
      { borrower: readers[0], copy: copies[14], loanedAgo: 32, returnedAgo: 22 },
      { borrower: readers[1], copy: copies[16], loanedAgo: 30, returnedAgo: 20 },
      { borrower: readers[2], copy: copies[19], loanedAgo: 28, returnedAgo: 18 },
      { borrower: readers[3], copy: copies[20], loanedAgo: 27, returnedAgo: 17 },
      { borrower: readers[0], copy: copies[23], loanedAgo: 26, returnedAgo: 16 },
      { borrower: readers[1], copy: copies[24], loanedAgo: 25, returnedAgo: 15 },
      { borrower: readers[2], copy: copies[28], loanedAgo: 24, returnedAgo: 14 },
      { borrower: readers[3], copy: copies[29], loanedAgo: 23, returnedAgo: 13 },
      { borrower: readers[0], copy: copies[31], loanedAgo: 22, returnedAgo: 12 },
      { borrower: readers[1], copy: copies[34], loanedAgo: 21, returnedAgo: 11 },
      { borrower: readers[2], copy: copies[35], loanedAgo: 20, returnedAgo: 10 },
      { borrower: readers[3], copy: copies[37], loanedAgo: 19, returnedAgo: 9 },
      { borrower: readers[0], copy: copies[38], loanedAgo: 18, returnedAgo: 8 },
      { borrower: readers[1], copy: copies[39], loanedAgo: 17, returnedAgo: 7 },
    ];

    for (const p of returnedPlan) {
      await makeLoan(p.borrower, p.copy, LoanStatus.RETURNED, p.loanedAgo, { returnedDaysAgo: p.returnedAgo });
    }

    // Cancelled loans — copies stay AVAILABLE.
    const cancelledPlan = [
      { borrower: readers[0], copy: copies[8], daysAgo: 15 },
      { borrower: readers[2], copy: copies[12], daysAgo: 12 },
      { borrower: readers[3], copy: copies[15], daysAgo: 10 },
      { borrower: readers[1], copy: copies[40], daysAgo: 9 },
    ];

    for (const p of cancelledPlan) {
      await makeLoan(p.borrower, p.copy, LoanStatus.CANCELLED, p.daysAgo, { returnedDaysAgo: p.daysAgo - 2 });
    }

    await LoanAuditEntry.bulkCreate(auditRows);
    console.log(`✅ Loans created (${loanCount}), audit rows (${auditRows.length})`);

    // --- Queue entries ---
    const bookForQueue = books[4]; // Братья Карамазовы
    await QueueEntry.create({
      userId: readers[1].id,
      bookId: bookForQueue.id,
      position: 1,
      status: QueueStatus.WAITING,
      expiresAt: new Date(now + 48 * 60 * 60 * 1000),
    });
    await QueueEntry.create({
      userId: readers[2].id,
      bookId: bookForQueue.id,
      position: 2,
      status: QueueStatus.WAITING,
      expiresAt: new Date(now + 48 * 60 * 60 * 1000),
    });
    await QueueEntry.create({
      userId: readers[0].id,
      bookId: books[14].id, // Мы
      position: 1,
      status: QueueStatus.WAITING,
      expiresAt: new Date(now + 48 * 60 * 60 * 1000),
    });
    console.log('✅ Queue entries created');

    // --- Recalculate book counters from real copy statuses ---
    for (const book of books) {
      const total = await BookCopy.count({ where: { bookId: book.id } });
      const available = await BookCopy.count({ where: { bookId: book.id, status: BookCopyStatus.AVAILABLE } });
      await book.update({ copiesCount: total, availableCopiesCount: available });
    }

    console.log('✅ Database seeded successfully');
    console.log(`\nTest accounts:`);
    console.log(`  Admin:     admin@library.com / admin123`);
    console.log(`  Librarian: librarian@library.com / librarian123`);
    console.log(`  Reader:    reader@library.com / reader123`);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    throw error;
  } finally {
    await sequelize.close();
  }
}

/** Clear all data */
export async function clearDatabase(): Promise<void> {
  await LoanAuditEntry.destroy({ where: {}, truncate: true, cascade: true });
  await QueueEntry.destroy({ where: {}, truncate: true, cascade: true });
  await Loan.destroy({ where: {}, truncate: true, cascade: true });
  await BookCopy.destroy({ where: {}, truncate: true, cascade: true });
  await Book.destroy({ where: {}, truncate: true, cascade: true });
  await RefreshToken.destroy({ where: {}, truncate: true, cascade: true });
  await User.destroy({ where: {}, truncate: true, cascade: true });
  console.log('✅ Database cleared');
}

seedDatabase();
