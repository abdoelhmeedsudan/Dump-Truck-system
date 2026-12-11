using DumpTruckManagementSystem.Domain.Entities;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace DumpTruckManagementSystem.Application.Rules
{
    /// <summary>
    /// قواعد دورة حياة الصيانة وربطها بحالة القلاب.
    /// - فتح صيانة مع "القلاب متوقف" → القلاب "تحت الصيانة" (إذا كان نشطاً).
    /// - إنهاء آخر صيانة مفتوحة متوقفة → القلاب "نشط" (إذا كان تحت الصيانة).
    /// القلاب "غير النشط" لا تتغير حالته تلقائياً.
    /// لا تستدعي SaveChanges: المعالج يحفظ كل التغييرات مرة واحدة.
    /// </summary>
    public static class MaintenanceWorkflow
    {
        private static void Fail(string message) => throw new BusinessRuleException(message);

        public static DateOnly Today() => DateOnly.FromDateTime(DateTime.Now);

        /// <summary>
        /// يحدد الحالة وتاريخ الانتهاء لسجل جديد ويتحقق من التواريخ.
        /// status = null → مفتوحة إذا كان القلاب متوقفاً، وإلا مكتملة.
        /// صيانة مكتملة بدون تاريخ انتهاء → تاريخ الانتهاء = تاريخ البداية.
        /// </summary>
        public static (MaintenanceStatus Status, DateOnly? EndDate) ResolveNew(
            MaintenanceStatus? status, bool truckStopped, DateOnly start, DateOnly? endDate, DateOnly today)
        {
            var resolved = status ?? (truckStopped ? MaintenanceStatus.Open : MaintenanceStatus.Completed);
            if (!Enum.IsDefined(resolved)) Fail("حالة الصيانة غير صحيحة");

            if (start > today) Fail("تاريخ بداية الصيانة لا يمكن أن يكون في المستقبل");

            if (resolved == MaintenanceStatus.Open)
            {
                if (endDate != null) Fail("الصيانة المفتوحة لا يكون لها تاريخ انتهاء، استخدم «إنهاء الصيانة» عند انتهائها");
                return (resolved, null);
            }

            var end = endDate ?? start;
            ValidateEndDate(start, end, today);
            return (resolved, end);
        }

        public static void ValidateEndDate(DateOnly start, DateOnly end, DateOnly today)
        {
            if (end < start) Fail("تاريخ انتهاء الصيانة لا يمكن أن يكون قبل تاريخ بدايتها");
            if (end > today) Fail("تاريخ انتهاء الصيانة لا يمكن أن يكون في المستقبل");
        }

        /// <summary>عند فتح صيانة متوقفة: القلاب النشط يصبح "تحت الصيانة".</summary>
        public static async Task MarkTruckUnderMaintenanceAsync(AppDbContext db, Guid truckId, string user, CancellationToken ct)
        {
            var truck = await db.DumpTrucks.FirstOrDefaultAsync(x => x.Id == truckId, ct);
            if (truck == null || truck.Status != DumpTruckStatus.Active) return;

            truck.Status = DumpTruckStatus.UnderMaintenance;
            truck.EditAt = DateTime.Now;
            truck.EditBy = user;
        }

        /// <summary>
        /// بعد إنهاء/حذف صيانة متوقفة: يعود القلاب "نشط" إذا لم تبقَ له صيانة متوقفة مفتوحة أخرى.
        /// </summary>
        public static async Task ReleaseTruckIfNoOpenAsync(AppDbContext db, Guid truckId, Guid closedRecordId, string user, CancellationToken ct)
        {
            var stillOpen = await db.MaintenanceRecords.AnyAsync(x =>
                x.DumpTruckId == truckId &&
                x.Id != closedRecordId &&
                x.TruckStopped &&
                x.Status == MaintenanceStatus.Open, ct);
            if (stillOpen) return;

            var truck = await db.DumpTrucks.FirstOrDefaultAsync(x => x.Id == truckId, ct);
            if (truck == null || truck.Status != DumpTruckStatus.UnderMaintenance) return;

            truck.Status = DumpTruckStatus.Active;
            truck.EditAt = DateTime.Now;
            truck.EditBy = user;
        }

        /// <summary>
        /// إنهاء صيانة مفتوحة. يمنع الإنهاء مرتين أو إنهاء صيانة غير مفتوحة.
        /// </summary>
        public static async Task CompleteAsync(AppDbContext db, MaintenanceRecord record, DateOnly endDate, string user, CancellationToken ct)
        {
            if (record.Status != MaintenanceStatus.Open)
                Fail("هذه الصيانة مكتملة مسبقاً ولا يمكن إنهاؤها مرة أخرى");

            ValidateEndDate(record.MaintenanceDate, endDate, Today());

            record.Status = MaintenanceStatus.Completed;
            record.EndDate = endDate;
            record.EditAt = DateTime.Now;
            record.EditBy = user;

            if (record.TruckStopped)
                await ReleaseTruckIfNoOpenAsync(db, record.DumpTruckId, record.Id, user, ct);
        }
    }
}
