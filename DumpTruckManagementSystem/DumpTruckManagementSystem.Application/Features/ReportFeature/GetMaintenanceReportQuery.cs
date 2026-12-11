using DumpTruckManagementSystem.Application.Dtos.ReportDtos;
using DumpTruckManagementSystem.Application.Rules;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;
using Microsoft.EntityFrameworkCore;
using System.Net;

namespace DumpTruckManagementSystem.Application.Features.ReportFeature
{
    /// <summary>
    /// تقرير الصيانة: التكاليف حسب القلاب/النوع/الورشة، تكلفة النقلة، وأيام التوقف.
    /// التصفية: الفترة (إجباري)، القلاب، نوع الصيانة (اختياريان).
    /// </summary>
    public record GetMaintenanceReportQuery(DateOnly From, DateOnly To, Guid? DumpTruckId, Guid? MaintenanceTypeId)
        : IRequest<Response<MaintenanceReportDto>>;

    public class GetMaintenanceReportQueryHandler : IRequestHandler<GetMaintenanceReportQuery, Response<MaintenanceReportDto>>
    {
        public const string UnknownWorkshop = "غير محدد";

        private readonly AppDbContext _context;

        public GetMaintenanceReportQueryHandler(AppDbContext context)
        {
            _context = context;
        }

        public async Task<Response<MaintenanceReportDto>> Handle(GetMaintenanceReportQuery request, CancellationToken ct)
        {
            if (request.From > request.To)
                throw new BusinessRuleException("تاريخ البداية يجب أن يكون قبل تاريخ النهاية");

            var from = request.From;
            var to = request.To;
            var today = MaintenanceWorkflow.Today();

            var records = _context.MaintenanceRecords.AsNoTracking();
            if (request.DumpTruckId.HasValue) records = records.Where(x => x.DumpTruckId == request.DumpTruckId);
            if (request.MaintenanceTypeId.HasValue) records = records.Where(x => x.MaintenanceTypeId == request.MaintenanceTypeId);

            // تكاليف: الصيانات التي بدأت داخل الفترة
            var costRecords = await records
                .Where(x => x.MaintenanceDate >= from && x.MaintenanceDate <= to)
                .Select(x => new { x.DumpTruckId, x.MaintenanceTypeId, x.PartsCost, x.LaborCost, x.TotalCost, x.DoneBy })
                .ToListAsync(ct);

            // توقف: كل توقف يتقاطع مع الفترة (حتى لو بدأ قبلها). السجلات القديمة المكتملة بلا تاريخ انتهاء غير معروفة المدة فتُستبعد.
            var stops = await records
                .Where(x => x.TruckStopped && x.MaintenanceDate <= to &&
                            (x.Status == MaintenanceStatus.Open || (x.EndDate != null && x.EndDate >= from)))
                .Select(x => new { x.DumpTruckId, x.MaintenanceDate, x.EndDate, x.Status })
                .ToListAsync(ct);

            var openCounts = await records
                .Where(x => x.Status == MaintenanceStatus.Open)
                .GroupBy(x => x.DumpTruckId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

            // النقلات الفعلية في الفترة
            var tripsQuery = _context.ShiftTruckEntries.AsNoTracking()
                .Where(x => x.Shift.ShiftDate >= from && x.Shift.ShiftDate <= to);
            if (request.DumpTruckId.HasValue) tripsQuery = tripsQuery.Where(x => x.DumpTruckId == request.DumpTruckId);
            var trips = await tripsQuery
                .GroupBy(x => x.DumpTruckId)
                .Select(g => new { g.Key, Trips = g.Sum(x => x.TripsCount) })
                .ToDictionaryAsync(x => x.Key, x => x.Trips, ct);

            var trucksQuery = _context.DumpTrucks.AsNoTracking();
            if (request.DumpTruckId.HasValue) trucksQuery = trucksQuery.Where(x => x.Id == request.DumpTruckId);
            var trucks = await trucksQuery.Select(x => new { x.Id, x.TruckNumber, x.PlateNumber }).ToListAsync(ct);

            var typeNames = await _context.MaintenanceTypes.AsNoTracking()
                .IgnoreQueryFilters() // يظهر اسم النوع حتى لو حُذف لاحقاً
                .Select(x => new { x.Id, x.Name })
                .ToDictionaryAsync(x => x.Id, x => x.Name, ct);

            // ---------------- حسب القلاب
            var byTruck = trucks.Select(t =>
            {
                var mine = costRecords.Where(r => r.DumpTruckId == t.Id).ToList();
                var total = mine.Sum(r => r.TotalCost);
                var truckTrips = trips.TryGetValue(t.Id, out var n) ? n : 0;
                var periods = stops
                    .Where(s => s.DumpTruckId == t.Id)
                    .Select(s => (s.MaintenanceDate, s.Status == MaintenanceStatus.Open ? (DateOnly?)null : s.EndDate));

                return new MaintenanceByTruckDto
                {
                    Id = t.Id,
                    Name = $"{t.TruckNumber} - {t.PlateNumber}",
                    Count = mine.Count,
                    PartsCost = mine.Sum(r => r.PartsCost),
                    LaborCost = mine.Sum(r => r.LaborCost),
                    TotalCost = total,
                    Trips = truckTrips,
                    CostPerTrip = truckTrips > 0 ? Math.Round(total / truckTrips, 2) : null,
                    DowntimeDays = MaintenanceCalculations.DowntimeDaysInRange(periods, from, to, today),
                    OpenCount = openCounts.TryGetValue(t.Id, out var o) ? o : 0
                };
            })
            .OrderByDescending(x => x.TotalCost)
            .ThenByDescending(x => x.DowntimeDays)
            .ThenBy(x => x.Name)
            .ToList();

            // ---------------- حسب النوع
            var byType = costRecords
                .GroupBy(r => r.MaintenanceTypeId)
                .Select(g => new MaintenanceByTypeDto
                {
                    Id = g.Key,
                    Name = typeNames.TryGetValue(g.Key, out var name) ? name : "—",
                    Count = g.Count(),
                    PartsCost = g.Sum(r => r.PartsCost),
                    LaborCost = g.Sum(r => r.LaborCost),
                    TotalCost = g.Sum(r => r.TotalCost),
                    AverageCost = Math.Round(g.Average(r => r.TotalCost), 2)
                })
                .OrderByDescending(x => x.TotalCost)
                .ToList();

            // ---------------- حسب الورشة (تجاهل المسافات واختلاف حالة الأحرف)
            var byWorkshop = costRecords
                .GroupBy(r => string.IsNullOrWhiteSpace(r.DoneBy) ? UnknownWorkshop : r.DoneBy.Trim(), StringComparer.OrdinalIgnoreCase)
                .Select(g => new MaintenanceByWorkshopDto
                {
                    Name = g.Key,
                    Count = g.Count(),
                    TotalCost = g.Sum(r => r.TotalCost),
                    AverageCost = Math.Round(g.Average(r => r.TotalCost), 2)
                })
                .OrderByDescending(x => x.TotalCost)
                .ToList();

            return new Response<MaintenanceReportDto>
            {
                Data = new MaintenanceReportDto { From = from, To = to, ByTruck = byTruck, ByType = byType, ByWorkshop = byWorkshop },
                Succeeded = true,
                HttpStatusCode = HttpStatusCode.OK
            };
        }
    }
}
