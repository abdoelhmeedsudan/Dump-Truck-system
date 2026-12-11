using DumpTruckManagementSystem.Application.Dtos.MaintenanceRecordDtos;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Persistence.Contexts;
using Microsoft.EntityFrameworkCore;

namespace DumpTruckManagementSystem.Application.Rules
{
    /// <summary>
    /// يحسب حالة الصيانة الدورية لكل (قلاب × نوع صيانة له جدول دوري).
    /// - الأنواع: النشطة التي لها IntervalDays أو IntervalTrips فقط.
    /// - القلابات: غير المحذوفة وغير "غير النشطة".
    /// - الأساس: آخر صيانة مكتملة من نفس النوع (تاريخ الانتهاء، أو البداية للسجلات القديمة)،
    ///   وإن لم توجد فتاريخ إضافة القلاب للنظام (NoHistory = true).
    /// - النقلات: مجموع النقلات الفعلية في الورديات بعد تاريخ الأساس.
    /// - إذا كانت هناك صيانة مفتوحة من نفس النوع للقلاب فلا يُحسب استحقاق (الصيانة جارية).
    /// </summary>
    public static class PreventiveMaintenanceService
    {
        public static async Task<List<PreventiveMaintenanceItemDto>> EvaluateAsync(AppDbContext db, DateOnly today, CancellationToken ct)
        {
            var types = await db.MaintenanceTypes.AsNoTracking()
                .Where(x => x.IsActive && ((x.IntervalDays != null && x.IntervalDays > 0) || (x.IntervalTrips != null && x.IntervalTrips > 0)))
                .Select(x => new { x.Id, x.Name, x.IntervalDays, x.IntervalTrips })
                .ToListAsync(ct);
            if (types.Count == 0) return new List<PreventiveMaintenanceItemDto>();

            var typeIds = types.Select(t => t.Id).ToList();

            var trucks = await db.DumpTrucks.AsNoTracking()
                .Where(x => x.Status != DumpTruckStatus.Inactive)
                .Select(x => new { x.Id, x.TruckNumber, x.CreatedAt })
                .ToListAsync(ct);

            var records = await db.MaintenanceRecords.AsNoTracking()
                .Where(x => typeIds.Contains(x.MaintenanceTypeId))
                .Select(x => new { x.DumpTruckId, x.MaintenanceTypeId, x.Status, x.MaintenanceDate, x.EndDate })
                .ToListAsync(ct);

            // آخر صيانة مكتملة لكل (قلاب، نوع)
            var lastDone = records
                .Where(r => r.Status == MaintenanceStatus.Completed)
                .GroupBy(r => (r.DumpTruckId, r.MaintenanceTypeId))
                .ToDictionary(g => g.Key, g => g.Max(r => r.EndDate ?? r.MaintenanceDate));

            var inProgress = records
                .Where(r => r.Status == MaintenanceStatus.Open)
                .Select(r => (r.DumpTruckId, r.MaintenanceTypeId))
                .ToHashSet();

            // النقلات اليومية لكل قلاب (مجمّعة في قاعدة البيانات)
            var dailyTrips = await db.ShiftTruckEntries.AsNoTracking()
                .Select(x => new { x.DumpTruckId, x.Shift.ShiftDate, x.TripsCount })
                .GroupBy(x => new { x.DumpTruckId, x.ShiftDate })
                .Select(g => new { g.Key.DumpTruckId, g.Key.ShiftDate, Trips = g.Sum(x => x.TripsCount) })
                .ToListAsync(ct);
            var tripsByTruck = dailyTrips.ToLookup(x => x.DumpTruckId);

            var result = new List<PreventiveMaintenanceItemDto>();

            foreach (var truck in trucks)
            {
                foreach (var type in types)
                {
                    if (inProgress.Contains((truck.Id, type.Id))) continue;

                    var hasHistory = lastDone.TryGetValue((truck.Id, type.Id), out var baseline);
                    if (!hasHistory) baseline = DateOnly.FromDateTime(truck.CreatedAt);

                    var tripsSince = tripsByTruck[truck.Id].Where(x => x.ShiftDate > baseline).Sum(x => x.Trips);
                    var eval = PreventiveMaintenanceCalculator.Evaluate(type.IntervalDays, type.IntervalTrips, baseline, tripsSince, today);

                    result.Add(new PreventiveMaintenanceItemDto
                    {
                        DumpTruckId = truck.Id,
                        TruckNumber = truck.TruckNumber,
                        MaintenanceTypeId = type.Id,
                        MaintenanceTypeName = type.Name,
                        IntervalDays = type.IntervalDays,
                        IntervalTrips = type.IntervalTrips,
                        LastDoneDate = baseline,
                        NoHistory = !hasHistory,
                        DueDate = eval.DueDate,
                        DaysRemaining = eval.DaysRemaining,
                        TripsSince = eval.TripsSince,
                        TripsRemaining = eval.TripsRemaining,
                        Status = eval.Status.ToString(),
                        StatusLabel = Label(eval.Status)
                    });
                }
            }

            return result
                .OrderByDescending(x => Enum.Parse<PreventiveStatus>(x.Status))
                .ThenBy(x => x.DaysRemaining ?? int.MaxValue)
                .ThenBy(x => x.TruckNumber)
                .ToList();
        }

        public static string Label(PreventiveStatus status) => status switch
        {
            PreventiveStatus.Overdue => "متأخرة",
            PreventiveStatus.Due => "مستحقة",
            PreventiveStatus.DueSoon => "قريبة الاستحقاق",
            _ => "سليمة"
        };

        /// <summary>وصف مختصر للاستحقاق لرسائل التنبيه.</summary>
        public static string Describe(PreventiveMaintenanceItemDto x)
        {
            var parts = new List<string>();
            if (x.IntervalDays.HasValue)
            {
                var passed = x.IntervalDays.Value - (x.DaysRemaining ?? 0);
                parts.Add($"مرّ {passed} يوم من {x.IntervalDays}");
            }
            if (x.IntervalTrips.HasValue)
                parts.Add($"{x.TripsSince} نقلة من {x.IntervalTrips}");

            var since = x.NoHistory
                ? $"لا توجد صيانة سابقة مسجلة، الحساب من {x.LastDoneDate:yyyy-MM-dd}"
                : $"آخر صيانة {x.LastDoneDate:yyyy-MM-dd}";

            return $"{x.MaintenanceTypeName} للقلاب {x.TruckNumber}: {string.Join(" / ", parts)} ({since})";
        }
    }
}
