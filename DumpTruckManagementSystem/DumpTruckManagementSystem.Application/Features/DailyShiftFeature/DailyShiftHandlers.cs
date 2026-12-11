using DumpTruckManagementSystem.Application.Dtos.DailyShiftDtos;
using DumpTruckManagementSystem.Domain.Entities;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;
using Microsoft.EntityFrameworkCore;
using System.Net;

namespace DumpTruckManagementSystem.Application.Features.DailyShiftFeature
{
    // =============================================================================================
    // قراءة وردية يوم (تاريخ + موقع). إن لم توجد: ShiftId = null و Rows فارغة.
    // =============================================================================================
    public record GetDailyShiftQuery(DateOnly ShiftDate, Guid SiteId) : IRequest<Response<DailyShiftDto>>;

    public class GetDailyShiftQueryHandler : IRequestHandler<GetDailyShiftQuery, Response<DailyShiftDto>>
    {
        private readonly AppDbContext _context;

        public GetDailyShiftQueryHandler(AppDbContext context)
        {
            _context = context;
        }

        public async Task<Response<DailyShiftDto>> Handle(GetDailyShiftQuery request, CancellationToken ct)
        {
            var dto = await DailyShiftReader.ReadAsync(_context, request.ShiftDate, request.SiteId, ct);
            return new Response<DailyShiftDto> { Data = dto, Succeeded = true, HttpStatusCode = HttpStatusCode.OK };
        }
    }

    internal static class DailyShiftReader
    {
        public static async Task<DailyShiftDto> ReadAsync(AppDbContext db, DateOnly date, Guid siteId, CancellationToken ct)
        {
            var shift = await db.Shifts.AsNoTracking()
                .Where(x => x.ShiftDate == date && x.SiteId == siteId)
                .Select(x => new { x.Id, x.Notes })
                .FirstOrDefaultAsync(ct);

            var dto = new DailyShiftDto { ShiftDate = date, SiteId = siteId };
            if (shift == null) return dto;

            dto.ShiftId = shift.Id;
            dto.Notes = shift.Notes;

            var entries = await db.ShiftTruckEntries.AsNoTracking()
                .Where(x => x.ShiftId == shift.Id)
                .OrderBy(x => x.DumpTruck.TruckNumber)
                .Select(x => new DailyShiftRowDto
                {
                    EntryId = x.Id,
                    DumpTruckId = x.DumpTruckId,
                    DriverId = x.DriverId,
                    TripsCount = x.TripsCount,
                    TripUnitPrice = x.TripUnitPrice,
                    Notes = x.Notes
                })
                .ToListAsync(ct);

            var entryIds = entries.Select(e => e.EntryId!.Value).ToList();
            var expenses = await db.ShiftExpenses.AsNoTracking()
                .Where(x => entryIds.Contains(x.ShiftTruckEntryId))
                .GroupBy(x => new { x.ShiftTruckEntryId, x.ExpenseTypeId })
                .Select(g => new { g.Key.ShiftTruckEntryId, g.Key.ExpenseTypeId, Amount = g.Sum(x => x.Amount) })
                .ToListAsync(ct);

            foreach (var row in entries)
                row.Expenses = expenses
                    .Where(x => x.ShiftTruckEntryId == row.EntryId)
                    .Select(x => new DailyShiftExpenseDto { ExpenseTypeId = x.ExpenseTypeId, Amount = x.Amount })
                    .ToList();

            dto.Rows = entries;
            return dto;
        }
    }

    // =============================================================================================
    // حفظ وردية يوم كاملة في عملية واحدة:
    // - تُنشأ الوردية إن لم تكن موجودة (تاريخ + موقع).
    // - كل قلاب في Rows: يُحدَّث سطره أو يُنشأ.
    // - القلابات الموجودة سابقاً وغير المرسلة: يُحذف سطرها ومصاريفه (حذف ناعم).
    // - المصاريف: لكل نوع، إن تغيّر المجموع تُستبدل بمصروف واحد بالمبلغ الجديد؛ وإن لم يتغيّر تبقى كما هي.
    // =============================================================================================
    public record SaveDailyShiftCommand(Guid userId, DailyShiftDto body) : IRequest<Response<DailyShiftDto>>;

    public class SaveDailyShiftCommandHandler : IRequestHandler<SaveDailyShiftCommand, Response<DailyShiftDto>>
    {
        private readonly AppDbContext _context;

        public SaveDailyShiftCommandHandler(AppDbContext context)
        {
            _context = context;
        }

        private static void Fail(string message) => throw new BusinessRuleException(message);

        public async Task<Response<DailyShiftDto>> Handle(SaveDailyShiftCommand request, CancellationToken ct)
        {
            var body = request.body;
            var user = request.userId.ToString();
            var now = DateTime.Now;
            var rows = body.Rows ?? new List<DailyShiftRowDto>();

            // ---------------- التحقق من المدخلات ----------------
            if (body.ShiftDate == default) Fail("تاريخ الوردية مطلوب");
            if (!await _context.Sites.AnyAsync(x => x.Id == body.SiteId, ct)) Fail("الموقع المحدد غير موجود");

            if (rows.GroupBy(r => r.DumpTruckId).Any(g => g.Count() > 1))
                Fail("لا يمكن تكرار نفس القلاب في الوردية");
            if (rows.Where(r => r.DriverId.HasValue).GroupBy(r => r.DriverId).Any(g => g.Count() > 1))
                Fail("لا يمكن تسجيل نفس السائق على أكثر من قلاب في الوردية");
            if (rows.Any(r => r.TripsCount < 0)) Fail("عدد النقلات لا يمكن أن يكون سالباً");
            if (rows.Any(r => r.TripUnitPrice < 0)) Fail("سعر النقلة لا يمكن أن يكون سالباً");
            if (rows.Any(r => r.Expenses.Any(e => e.Amount < 0))) Fail("مبلغ المصروف لا يمكن أن يكون سالباً");
            if (rows.Any(r => r.Expenses.GroupBy(e => e.ExpenseTypeId).Any(g => g.Count() > 1)))
                Fail("نوع المصروف مكرر في نفس السطر");

            var truckIds = rows.Select(r => r.DumpTruckId).ToList();
            var trucks = await _context.DumpTrucks.AsNoTracking()
                .Where(x => truckIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, x => new { x.TruckNumber, x.Status }, ct);
            if (trucks.Count != truckIds.Count) Fail("أحد القلابات المحددة غير موجود");

            var driverIds = rows.Where(r => r.DriverId.HasValue).Select(r => r.DriverId!.Value).ToList();
            var drivers = await _context.Drivers.AsNoTracking()
                .Where(x => driverIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, x => new { x.FullName, x.IsActive }, ct);
            if (drivers.Count != driverIds.Count) Fail("أحد السائقين المحددين غير موجود");

            var typeIds = rows.SelectMany(r => r.Expenses).Where(e => e.Amount > 0).Select(e => e.ExpenseTypeId).Distinct().ToList();
            var types = await _context.ExpenseTypes.AsNoTracking()
                .Where(x => typeIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, x => new { x.Name, x.IsActive }, ct);
            if (types.Count != typeIds.Count) Fail("أحد أنواع المصاريف غير موجود");

            // ---------------- الوردية ----------------
            var shift = await _context.Shifts
                .FirstOrDefaultAsync(x => x.ShiftDate == body.ShiftDate && x.SiteId == body.SiteId, ct);

            if (shift == null)
            {
                shift = new Shift
                {
                    ShiftDate = body.ShiftDate,
                    SiteId = body.SiteId,
                    Notes = body.Notes,
                    CreatedBy = user
                };
                _context.Shifts.Add(shift);
            }
            else if (shift.Notes != body.Notes)
            {
                shift.Notes = body.Notes;
                shift.EditAt = now;
                shift.EditBy = user;
            }

            var existingEntries = shift.Id == Guid.Empty
                ? new List<ShiftTruckEntry>()
                : await _context.ShiftTruckEntries.Where(x => x.ShiftId == shift.Id).ToListAsync(ct);

            var existingEntryIds = existingEntries.Select(e => e.Id).ToList();
            var existingExpenses = await _context.ShiftExpenses
                .Where(x => existingEntryIds.Contains(x.ShiftTruckEntryId))
                .ToListAsync(ct);

            // ---------------- السطور ----------------
            foreach (var row in rows)
            {
                var entry = existingEntries.FirstOrDefault(e => e.DumpTruckId == row.DumpTruckId);
                var truck = trucks[row.DumpTruckId];

                // قلاب جديد في الوردية يجب أن يكون نشطاً
                if (entry == null && truck.Status != DumpTruckStatus.Active)
                    Fail(truck.Status == DumpTruckStatus.UnderMaintenance
                        ? $"القلاب ({truck.TruckNumber}) تحت الصيانة ولا يمكن تسجيله في وردية"
                        : $"القلاب ({truck.TruckNumber}) غير نشط ولا يمكن تسجيله في وردية");

                // سائق جديد على السطر يجب أن يكون نشطاً
                if (row.DriverId.HasValue && row.DriverId != entry?.DriverId && !drivers[row.DriverId.Value].IsActive)
                    Fail($"السائق ({drivers[row.DriverId.Value].FullName}) غير نشط");

                if (entry == null)
                {
                    entry = new ShiftTruckEntry
                    {
                        Shift = shift,
                        DumpTruckId = row.DumpTruckId,
                        CreatedBy = user
                    };
                    _context.ShiftTruckEntries.Add(entry);
                }
                else
                {
                    entry.EditAt = now;
                    entry.EditBy = user;
                }

                entry.DriverId = row.DriverId;
                entry.TripsCount = row.TripsCount;
                entry.TripUnitPrice = row.TripUnitPrice;
                entry.Notes = row.Notes;

                // المصاريف حسب النوع
                var mine = existingExpenses.Where(x => x.ShiftTruckEntryId == entry.Id && entry.Id != Guid.Empty).ToList();
                var allTypes = row.Expenses.Select(e => e.ExpenseTypeId).Union(mine.Select(x => x.ExpenseTypeId)).Distinct();

                foreach (var typeId in allTypes)
                {
                    var newAmount = row.Expenses.Where(e => e.ExpenseTypeId == typeId).Sum(e => e.Amount);
                    var old = mine.Where(x => x.ExpenseTypeId == typeId).ToList();
                    if (newAmount == old.Sum(x => x.Amount)) continue; // لم يتغيّر

                    foreach (var o in old)
                    {
                        o.IsDeleted = true;
                        o.EditAt = now;
                        o.EditBy = user;
                    }

                    if (newAmount > 0)
                    {
                        // نوع جديد على السطر يجب أن يكون نشطاً
                        if (old.Count == 0 && !types[typeId].IsActive)
                            Fail($"نوع المصروف ({types[typeId].Name}) غير نشط");

                        _context.ShiftExpenses.Add(new ShiftExpense
                        {
                            ShiftTruckEntry = entry,
                            ExpenseTypeId = typeId,
                            Amount = newAmount,
                            CreatedBy = user
                        });
                    }
                }
            }

            // القلابات التي أُزيلت من الوردية
            foreach (var removed in existingEntries.Where(e => !truckIds.Contains(e.DumpTruckId)))
            {
                removed.IsDeleted = true;
                removed.EditAt = now;
                removed.EditBy = user;
                foreach (var x in existingExpenses.Where(x => x.ShiftTruckEntryId == removed.Id))
                {
                    x.IsDeleted = true;
                    x.EditAt = now;
                    x.EditBy = user;
                }
            }

            await _context.SaveChangesAsync(ct);

            var saved = await DailyShiftReader.ReadAsync(_context, body.ShiftDate, body.SiteId, ct);
            return new Response<DailyShiftDto>
            {
                Data = saved,
                Succeeded = true,
                Message = "تم حفظ الوردية بنجاح",
                HttpStatusCode = HttpStatusCode.OK
            };
        }
    }
}
