using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace DumpTruckManagementSystem.Application.Rules
{
    /// <summary>
    /// قواعد العمل المشتركة بين معالجات الإنشاء/التعديل/الحذف.
    /// كل دالة ترمي BusinessRuleException برسالة عربية عند المخالفة.
    /// excludeId: معرف السجل الحالي عند التعديل (لاستثنائه من فحص التكرار).
    /// </summary>
    public static class BusinessRules
    {
        private static void Fail(string message) => throw new BusinessRuleException(message);

        private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

        // =========================================================================================
        // القلاب
        // =========================================================================================
        public static async Task ValidateDumpTruckAsync(AppDbContext db, string truckNumber, string plateNumber,
            decimal loadCapacity, Guid? excludeId, CancellationToken ct)
        {
            var number = Clean(truckNumber);
            var plate = Clean(plateNumber);

            if (number == null) Fail("رقم القلاب مطلوب");
            if (plate == null) Fail("رقم اللوحة مطلوب");
            if (loadCapacity < 0) Fail("سعة الحمولة لا يمكن أن تكون سالبة");

            if (await db.DumpTrucks.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.TruckNumber == number, ct))
                Fail($"رقم القلاب ({number}) مستخدم مسبقاً");

            if (await db.DumpTrucks.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.PlateNumber == plate, ct))
                Fail($"رقم اللوحة ({plate}) مستخدم مسبقاً");
        }

        public static async Task ValidateDumpTruckDeleteAsync(AppDbContext db, Guid id, CancellationToken ct)
        {
            if (await db.ShiftTruckEntries.AnyAsync(x => !x.IsDeleted && x.DumpTruckId == id, ct)
                || await db.MaintenanceRecords.AnyAsync(x => !x.IsDeleted && x.DumpTruckId == id, ct))
                Fail("لا يمكن حذف القلاب لوجود ورديات أو سجلات صيانة مرتبطة به، غيّر حالته إلى غير نشط بدلاً من الحذف");
        }

        // =========================================================================================
        // السائق
        // =========================================================================================
        public static async Task ValidateDriverAsync(AppDbContext db, string fullName, string? nationalId,
            Guid? excludeId, CancellationToken ct)
        {
            if (Clean(fullName) == null) Fail("اسم السائق مطلوب");

            var nid = Clean(nationalId);
            if (nid != null && await db.Drivers.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.NationalId == nid, ct))
                Fail($"رقم الهوية ({nid}) مسجل لسائق آخر");
        }

        public static async Task ValidateDriverDeleteAsync(AppDbContext db, Guid id, CancellationToken ct)
        {
            if (await db.ShiftTruckEntries.AnyAsync(x => !x.IsDeleted && x.DriverId == id, ct))
                Fail("لا يمكن حذف السائق لوجود ورديات مرتبطة به، اجعله غير نشط بدلاً من الحذف");
        }

        // =========================================================================================
        // الموقع
        // =========================================================================================
        public static async Task ValidateSiteAsync(AppDbContext db, string name, string? code, Guid? excludeId, CancellationToken ct)
        {
            var n = Clean(name);
            if (n == null) Fail("اسم الموقع مطلوب");

            if (await db.Sites.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.Name == n, ct))
                Fail($"اسم الموقع ({n}) موجود مسبقاً");

            var c = Clean(code);
            if (c != null && await db.Sites.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.Code == c, ct))
                Fail($"كود الموقع ({c}) مستخدم مسبقاً");
        }

        public static async Task ValidateSiteDeleteAsync(AppDbContext db, Guid id, CancellationToken ct)
        {
            if (await db.Shifts.AnyAsync(x => !x.IsDeleted && x.SiteId == id, ct)
                || await db.RevenueRates.AnyAsync(x => !x.IsDeleted && x.SiteId == id, ct))
                Fail("لا يمكن حذف الموقع لوجود ورديات أو أسعار نقلات مرتبطة به");
        }

        // =========================================================================================
        // أنواع المصاريف / الصيانة
        // =========================================================================================
        public static async Task ValidateExpenseTypeAsync(AppDbContext db, string name, Guid? excludeId, CancellationToken ct)
        {
            var n = Clean(name);
            if (n == null) Fail("اسم نوع المصروف مطلوب");
            if (await db.ExpenseTypes.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.Name == n, ct))
                Fail($"نوع المصروف ({n}) موجود مسبقاً");
        }

        public static async Task ValidateExpenseTypeDeleteAsync(AppDbContext db, Guid id, CancellationToken ct)
        {
            if (await db.ShiftExpenses.AnyAsync(x => !x.IsDeleted && x.ExpenseTypeId == id, ct))
                Fail("لا يمكن حذف نوع المصروف لوجود مصاريف مرتبطة به، اجعله غير نشط بدلاً من الحذف");
        }

        public static async Task ValidateMaintenanceTypeAsync(AppDbContext db, string name, Guid? excludeId, CancellationToken ct,
            int? intervalDays = null, int? intervalTrips = null)
        {
            if (intervalDays <= 0) Fail("فترة الصيانة بالأيام يجب أن تكون أكبر من صفر");
            if (intervalTrips <= 0) Fail("فترة الصيانة بعدد النقلات يجب أن تكون أكبر من صفر");

            var n = Clean(name);
            if (n == null) Fail("اسم نوع الصيانة مطلوب");
            if (await db.MaintenanceTypes.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.Name == n, ct))
                Fail($"نوع الصيانة ({n}) موجود مسبقاً");
        }

        public static async Task ValidateMaintenanceTypeDeleteAsync(AppDbContext db, Guid id, CancellationToken ct)
        {
            if (await db.MaintenanceRecords.AnyAsync(x => !x.IsDeleted && x.MaintenanceTypeId == id, ct))
                Fail("لا يمكن حذف نوع الصيانة لوجود سجلات صيانة مرتبطة به، اجعله غير نشط بدلاً من الحذف");
        }

        // =========================================================================================
        // الوردية: وردية واحدة لكل (تاريخ + موقع)
        // =========================================================================================
        public static async Task ValidateShiftAsync(AppDbContext db, DateOnly shiftDate, Guid siteId, Guid? excludeId, CancellationToken ct)
        {
            if (shiftDate == default) Fail("تاريخ الوردية مطلوب");

            if (!await db.Sites.AnyAsync(x => x.Id == siteId && !x.IsDeleted, ct))
                Fail("الموقع المحدد غير موجود");

            if (await db.Shifts.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.ShiftDate == shiftDate && x.SiteId == siteId, ct))
                Fail($"توجد وردية مسجلة مسبقاً لنفس الموقع بتاريخ {shiftDate:yyyy-MM-dd}");
        }

        public static async Task ValidateShiftDeleteAsync(AppDbContext db, Guid id, CancellationToken ct)
        {
            if (await db.ShiftTruckEntries.AnyAsync(x => !x.IsDeleted && x.ShiftId == id, ct))
                Fail("لا يمكن حذف الوردية لوجود قلابات مسجلة فيها، احذف سطور القلابات أولاً");
        }

        // =========================================================================================
        // سطر القلاب في الوردية
        // =========================================================================================
        /// <param name="previousTruckId">القلاب المسجل سابقاً (عند التعديل) - فحص الحالة يتم فقط عند تغيير القلاب</param>
        /// <param name="previousDriverId">السائق المسجل سابقاً (عند التعديل) - فحص النشاط يتم فقط عند تغيير السائق</param>
        public static async Task ValidateShiftTruckEntryAsync(AppDbContext db, Guid shiftId, Guid dumpTruckId, Guid? driverId,
            int tripsCount, decimal? tripUnitPrice, Guid? excludeId, Guid? previousTruckId, Guid? previousDriverId, CancellationToken ct)
        {
            if (tripsCount < 0) Fail("عدد النقلات لا يمكن أن يكون سالباً");
            if (tripUnitPrice < 0) Fail("سعر النقلة لا يمكن أن يكون سالباً");

            if (!await db.Shifts.AnyAsync(x => x.Id == shiftId && !x.IsDeleted, ct))
                Fail("الوردية المحددة غير موجودة");

            var truck = await db.DumpTrucks.AsNoTracking()
                .Where(x => x.Id == dumpTruckId && !x.IsDeleted)
                .Select(x => new { x.TruckNumber, x.Status })
                .FirstOrDefaultAsync(ct);
            if (truck == null) Fail("القلاب المحدد غير موجود");

            if (dumpTruckId != previousTruckId && truck!.Status != DumpTruckStatus.Active)
                Fail(truck.Status == DumpTruckStatus.UnderMaintenance
                    ? $"القلاب ({truck.TruckNumber}) تحت الصيانة ولا يمكن تسجيله في وردية"
                    : $"القلاب ({truck.TruckNumber}) غير نشط ولا يمكن تسجيله في وردية");

            if (await db.ShiftTruckEntries.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.ShiftId == shiftId && x.DumpTruckId == dumpTruckId, ct))
                Fail($"القلاب ({truck!.TruckNumber}) مسجل مسبقاً في هذه الوردية");

            if (driverId.HasValue)
            {
                var driver = await db.Drivers.AsNoTracking()
                    .Where(x => x.Id == driverId && !x.IsDeleted)
                    .Select(x => new { x.FullName, x.IsActive })
                    .FirstOrDefaultAsync(ct);
                if (driver == null) Fail("السائق المحدد غير موجود");

                if (driverId != previousDriverId && !driver!.IsActive)
                    Fail($"السائق ({driver.FullName}) غير نشط");

                if (await db.ShiftTruckEntries.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.ShiftId == shiftId && x.DriverId == driverId, ct))
                    Fail($"السائق ({driver!.FullName}) مسجل على قلاب آخر في نفس الوردية");
            }
        }

        public static async Task ValidateShiftTruckEntryDeleteAsync(AppDbContext db, Guid id, CancellationToken ct)
        {
            if (await db.ShiftExpenses.AnyAsync(x => !x.IsDeleted && x.ShiftTruckEntryId == id, ct))
                Fail("لا يمكن حذف سطر القلاب لوجود مصاريف مرتبطة به، احذف المصاريف أولاً");
        }

        // =========================================================================================
        // مصروف الوردية
        // =========================================================================================
        public static async Task ValidateShiftExpenseAsync(AppDbContext db, Guid shiftTruckEntryId, Guid expenseTypeId,
            decimal amount, Guid? previousExpenseTypeId, CancellationToken ct)
        {
            if (amount <= 0) Fail("مبلغ المصروف يجب أن يكون أكبر من صفر");

            if (!await db.ShiftTruckEntries.AnyAsync(x => x.Id == shiftTruckEntryId && !x.IsDeleted, ct))
                Fail("سطر القلاب في الوردية غير موجود");

            var type = await db.ExpenseTypes.AsNoTracking()
                .Where(x => x.Id == expenseTypeId && !x.IsDeleted)
                .Select(x => new { x.Name, x.IsActive })
                .FirstOrDefaultAsync(ct);
            if (type == null) Fail("نوع المصروف غير موجود");
            if (expenseTypeId != previousExpenseTypeId && !type!.IsActive)
                Fail($"نوع المصروف ({type.Name}) غير نشط");
        }

        // =========================================================================================
        // سجل الصيانة
        // =========================================================================================
        public static async Task ValidateMaintenanceRecordAsync(AppDbContext db, DateOnly maintenanceDate, Guid dumpTruckId,
            Guid maintenanceTypeId, decimal partsCost, decimal laborCost, Guid? previousTypeId, CancellationToken ct)
        {
            if (maintenanceDate == default) Fail("تاريخ الصيانة مطلوب");
            if (partsCost < 0 || laborCost < 0) Fail("تكاليف الصيانة لا يمكن أن تكون سالبة");

            if (!await db.DumpTrucks.AnyAsync(x => x.Id == dumpTruckId && !x.IsDeleted, ct))
                Fail("القلاب المحدد غير موجود");

            var type = await db.MaintenanceTypes.AsNoTracking()
                .Where(x => x.Id == maintenanceTypeId && !x.IsDeleted)
                .Select(x => new { x.Name, x.IsActive })
                .FirstOrDefaultAsync(ct);
            if (type == null) Fail("نوع الصيانة غير موجود");
            if (maintenanceTypeId != previousTypeId && !type!.IsActive)
                Fail($"نوع الصيانة ({type.Name}) غير نشط");
        }

        // =========================================================================================
        // سعر النقلة: سعر واحد لكل (موقع + تاريخ بداية)
        // =========================================================================================
        public static async Task ValidateRevenueRateAsync(AppDbContext db, Guid siteId, DateOnly effectiveFrom, decimal ratePerTrip,
            string currencyCode, decimal? exchangeRateToSar, Guid? excludeId, CancellationToken ct)
        {
            if (effectiveFrom == default) Fail("تاريخ سريان السعر مطلوب");
            if (ratePerTrip < 0) Fail("سعر النقلة لا يمكن أن يكون سالباً");
            if (Clean(currencyCode) == null) Fail("رمز العملة مطلوب");
            if (exchangeRateToSar <= 0) Fail("سعر الصرف يجب أن يكون أكبر من صفر");

            if (!await db.Sites.AnyAsync(x => x.Id == siteId && !x.IsDeleted, ct))
                Fail("الموقع المحدد غير موجود");

            if (await db.RevenueRates.AnyAsync(x => !x.IsDeleted && x.Id != excludeId && x.SiteId == siteId && x.EffectiveFrom == effectiveFrom, ct))
                Fail($"يوجد سعر مسجل مسبقاً لنفس الموقع يبدأ من {effectiveFrom:yyyy-MM-dd}");
        }
    }
}
