using DumpTruckManagementSystem.Application.Dtos.ReportDtos;
using DumpTruckManagementSystem.Application.Rules;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;
using Microsoft.EntityFrameworkCore;
using System.Net;

namespace DumpTruckManagementSystem.Application.Features.ReportFeature
{
    /// <summary>
    /// تقرير مجمّع لفترة: Type = trucks | drivers | sites
    /// - trucks : النقلات والإيراد ومصاريف التشغيل والصيانة وصافي الربح لكل قلاب
    /// - drivers: أيام العمل والنقلات والإيراد لكل سائق
    /// - sites  : الورديات والنقلات والإيراد ومصاريف التشغيل لكل موقع (الصيانة لا ترتبط بموقع)
    /// </summary>
    public record GetReportQuery(string Type, DateOnly From, DateOnly To) : IRequest<Response<List<ReportRowDto>>>;

    public class GetReportQueryHandler : IRequestHandler<GetReportQuery, Response<List<ReportRowDto>>>
    {
        private readonly AppDbContext _context;

        public GetReportQueryHandler(AppDbContext context)
        {
            _context = context;
        }

        public async Task<Response<List<ReportRowDto>>> Handle(GetReportQuery request, CancellationToken ct)
        {
            if (request.From > request.To)
                throw new BusinessRuleException("تاريخ البداية يجب أن يكون قبل تاريخ النهاية");

            var from = request.From;
            var to = request.To;
            var revenue = await RevenueCalculator.LoadAsync(_context, ct);

            // سطور التشغيل في الفترة
            var entries = (await _context.ShiftTruckEntries.AsNoTracking()
                .Where(x => x.Shift.ShiftDate >= from && x.Shift.ShiftDate <= to)
                .Select(x => new
                {
                    x.Id,
                    x.ShiftId,
                    x.DumpTruckId,
                    x.DriverId,
                    x.Shift.SiteId,
                    x.Shift.ShiftDate,
                    x.TripsCount,
                    x.TripUnitPrice
                })
                .ToListAsync(ct))
                .Select(x => new
                {
                    x.Id,
                    x.ShiftId,
                    x.DumpTruckId,
                    x.DriverId,
                    x.SiteId,
                    x.TripsCount,
                    Revenue = revenue.Revenue(x.TripsCount, x.TripUnitPrice, x.SiteId, x.ShiftDate)
                })
                .ToList();

            // مصاريف التشغيل لكل سطر
            var expenseByEntry = await _context.ShiftExpenses.AsNoTracking()
                .Where(x => x.ShiftTruckEntry.Shift.ShiftDate >= from && x.ShiftTruckEntry.Shift.ShiftDate <= to)
                .GroupBy(x => x.ShiftTruckEntryId)
                .Select(g => new { EntryId = g.Key, Amount = g.Sum(x => x.Amount) })
                .ToDictionaryAsync(x => x.EntryId, x => x.Amount, ct);

            decimal ExpenseOf(Guid entryId) => expenseByEntry.TryGetValue(entryId, out var a) ? a : 0;

            List<ReportRowDto> rows;

            switch ((request.Type ?? string.Empty).ToLowerInvariant())
            {
                case "trucks":
                {
                    var maintenance = await _context.MaintenanceRecords.AsNoTracking()
                        .Where(x => x.MaintenanceDate >= from && x.MaintenanceDate <= to)
                        .GroupBy(x => x.DumpTruckId)
                        .Select(g => new { Id = g.Key, Cost = g.Sum(x => x.TotalCost) })
                        .ToDictionaryAsync(x => x.Id, x => x.Cost, ct);

                    var trucks = await _context.DumpTrucks.AsNoTracking()
                        .Select(x => new { x.Id, x.TruckNumber, x.PlateNumber })
                        .ToListAsync(ct);

                    rows = trucks.Select(t =>
                    {
                        var mine = entries.Where(e => e.DumpTruckId == t.Id).ToList();
                        return new ReportRowDto
                        {
                            Id = t.Id,
                            Name = $"{t.TruckNumber} - {t.PlateNumber}",
                            WorkDays = mine.Select(e => e.ShiftId).Distinct().Count(),
                            Trips = mine.Sum(e => e.TripsCount),
                            Revenue = mine.Sum(e => e.Revenue),
                            ShiftExpenses = mine.Sum(e => ExpenseOf(e.Id)),
                            MaintenanceCost = maintenance.TryGetValue(t.Id, out var c) ? c : 0
                        };
                    }).ToList();
                    break;
                }

                case "drivers":
                {
                    var drivers = await _context.Drivers.AsNoTracking()
                        .Select(x => new { x.Id, x.FullName })
                        .ToListAsync(ct);

                    rows = drivers.Select(d =>
                    {
                        var mine = entries.Where(e => e.DriverId == d.Id).ToList();
                        return new ReportRowDto
                        {
                            Id = d.Id,
                            Name = d.FullName,
                            WorkDays = mine.Select(e => e.ShiftId).Distinct().Count(),
                            Trips = mine.Sum(e => e.TripsCount),
                            Revenue = mine.Sum(e => e.Revenue),
                            ShiftExpenses = mine.Sum(e => ExpenseOf(e.Id))
                        };
                    }).ToList();
                    break;
                }

                case "sites":
                {
                    var sites = await _context.Sites.AsNoTracking()
                        .Select(x => new { x.Id, x.Name })
                        .ToListAsync(ct);

                    rows = sites.Select(s =>
                    {
                        var mine = entries.Where(e => e.SiteId == s.Id).ToList();
                        return new ReportRowDto
                        {
                            Id = s.Id,
                            Name = s.Name,
                            WorkDays = mine.Select(e => e.ShiftId).Distinct().Count(),
                            Trips = mine.Sum(e => e.TripsCount),
                            Revenue = mine.Sum(e => e.Revenue),
                            ShiftExpenses = mine.Sum(e => ExpenseOf(e.Id))
                        };
                    }).ToList();
                    break;
                }

                default:
                    throw new BusinessRuleException($"نوع التقرير غير معروف: {request.Type}");
            }

            return new Response<List<ReportRowDto>>
            {
                Data = rows.OrderByDescending(x => x.NetProfit).ThenBy(x => x.Name).ToList(),
                Succeeded = true,
                HttpStatusCode = HttpStatusCode.OK
            };
        }
    }
}
